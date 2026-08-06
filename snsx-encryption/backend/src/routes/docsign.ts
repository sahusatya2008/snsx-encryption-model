import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { authenticate, optionalAuth } from '../middleware/auth';
import {
  generateSigningKey, getSigningKeys, signDocument, verifyDocument,
  verifyDocumentById, getDocuments as getSignedDocuments, deleteDocument as deleteSignedDocument,
  signBulk, generateVerificationQR, getStats,
} from '../services/docsign';
import {
  createDocument, getDocuments, getDocument, updateDocument,
  deleteDocument, signUserDocument, exportDocument,
  uploadAndDecrypt, getDocumentTracking, getUserTracking,
  getExportedDocument, getUserStats, getDocumentStats,
  addTracking, getDocumentTracking as getTracking,
  generateDocumentPDF,
  exportSecurePDF, decryptSecurePDFFile, getSecureDocumentByHash,
  togglePdfDownloadPermission, canDownloadPDF, getAnyDocument,
  getAllUserActivities,
} from '../services/docsign-editor';

export default function docSignRoutes(): Router {
  const router = Router();

  router.post('/keys', (req: Request, res: Response) => {
    try {
      const { name } = req.body;
      if (!name) return res.status(400).json({ error: 'name required' });
      const key = generateSigningKey(name);
      res.json(key);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/keys', (req: Request, res: Response) => {
    try { res.json(getSigningKeys()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/sign-legacy', (req: Request, res: Response) => {
    try {
      const { keyId, document, name } = req.body;
      if (!keyId || !document) return res.status(400).json({ error: 'keyId and document required' });
      const result = signDocument(keyId, document, name);
      if (!result) return res.status(404).json({ error: 'Signing key not found' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/verify', (req: Request, res: Response) => {
    try {
      const { document, signature, publicKey } = req.body;
      if (!document || !signature || !publicKey) {
        return res.status(400).json({ error: 'document, signature, and publicKey required' });
      }
      const valid = verifyDocument(document, signature, publicKey);
      res.json({ valid, documentHash: crypto.createHash('sha256').update(document, 'utf-8').digest('hex') });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/verify/:docId', (req: Request, res: Response) => {
    try {
      const result = verifyDocumentById(req.params.docId);
      if (!result) return res.status(404).json({ error: 'Document not found' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/documents-legacy', (req: Request, res: Response) => {
    try { res.json(getSignedDocuments()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.delete('/documents-legacy/:docId', (req: Request, res: Response) => {
    try {
      const ok = deleteSignedDocument(req.params.docId);
      if (!ok) return res.status(404).json({ error: 'Document not found' });
      res.json({ deleted: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/sign-bulk', (req: Request, res: Response) => {
    try {
      const { keyId, documents } = req.body;
      if (!keyId || !documents) return res.status(400).json({ error: 'keyId and documents required' });
      const results = signBulk(keyId, documents);
      res.json({ signed: results.length, documents: results });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/stats', (req: Request, res: Response) => {
    try { res.json(getStats()); }
    catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/status', (req: Request, res: Response) => {
    res.json({ status: 'ok', type: 'Ed25519 Document Signing' });
  });

  router.post('/documents', authenticate, (req: Request, res: Response) => {
    try {
      const { name, content } = req.body;
      if (!name || !content) return res.status(400).json({ error: 'name and content required' });
      const doc = createDocument(req.user!.id, name, content);
      addTracking(doc.id, req.user!.id, 'created', req, `Document "${name}" created`);
      res.json(doc);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/documents', authenticate, (req: Request, res: Response) => {
    try {
      res.json(getDocuments(req.user!.id));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/documents/:docId', authenticate, (req: Request, res: Response) => {
    try {
      const doc = getDocument(req.params.docId, req.user!.id);
      if (!doc) return res.status(404).json({ error: 'Document not found' });
      res.json(doc);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.put('/documents/:docId', authenticate, (req: Request, res: Response) => {
    try {
      const { name, content } = req.body;
      const doc = updateDocument(req.params.docId, req.user!.id, { name, content });
      if (!doc) return res.status(404).json({ error: 'Document not found' });
      res.json(doc);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.delete('/documents/:docId', authenticate, (req: Request, res: Response) => {
    try {
      const ok = deleteDocument(req.params.docId, req.user!.id);
      if (!ok) return res.status(404).json({ error: 'Document not found' });
      res.json({ deleted: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/documents/:docId/sign', authenticate, (req: Request, res: Response) => {
    try {
      const { keyId } = req.body;
      if (!keyId) return res.status(400).json({ error: 'keyId required' });
      const result = signUserDocument(req.params.docId, req.user!.id, keyId);
      if (!result) return res.status(404).json({ error: 'Document or signing key not found' });
      addTracking(req.params.docId, req.user!.id, 'signed', req, `Document signed with key ${result.doc.keyFingerprint}`);
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/documents/:docId/export', authenticate, (req: Request, res: Response) => {
    try {
      const { password } = req.body;
      const result = exportDocument(req.params.docId, req.user!.id, password || null, req);
      if (!result) return res.status(404).json({ error: 'Document not found' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/documents/:docId/export-pdf', async (req: Request, res: Response) => {
    try {
      if (!canDownloadPDF(req.params.docId)) return res.status(403).json({ error: 'PDF download not allowed by document author' });
      const doc = getAnyDocument(req.params.docId);
      if (!doc) return res.status(404).json({ error: 'Document not found' });
      const pdf = await generateDocumentPDF(doc);
      addTracking(doc.id, (req as any).user?.id || 'anonymous', 'exported', req, 'PDF downloaded (authorized)');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${doc.name.replace(/[^a-zA-Z0-9_\- ]/g, '')}.pdf"`);
      res.send(pdf);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/documents/:docId/tracking', authenticate, (req: Request, res: Response) => {
    try {
      const stats = getDocumentStats(req.params.docId, req.user!.id);
      if (!stats.document) return res.status(404).json({ error: 'Document not found' });
      res.json(stats);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/tracking', authenticate, (req: Request, res: Response) => {
    try {
      res.json(getUserTracking(req.user!.id));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/verify-upload', optionalAuth, (req: Request, res: Response) => {
    try {
      const { encryptedPackage, password } = req.body;
      if (!encryptedPackage) return res.status(400).json({ error: 'Encrypted package required' });
      const result = uploadAndDecrypt(encryptedPackage, password || null, req);
      if (!result) return res.status(400).json({ error: 'Invalid package or password' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/user-stats', authenticate, (req: Request, res: Response) => {
    try {
      res.json(getUserStats(req.user!.id));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/documents/:docId/export-secure', authenticate, (req: Request, res: Response) => {
    try {
      const { password } = req.body;
      if (!password) return res.status(400).json({ error: 'Password is mandatory for secure export' });
      const result = exportSecurePDF(req.params.docId, req.user!.id, password, req);
      if (!result) return res.status(404).json({ error: 'Document not found' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.post('/decrypt-secure-file', optionalAuth, (req: Request, res: Response) => {
    try {
      const { encryptedData, password } = req.body;
      if (!encryptedData) return res.status(400).json({ error: 'Encrypted data required' });
      if (!password) return res.status(400).json({ error: 'Password required' });
      const result = decryptSecurePDFFile(encryptedData, password, req);
      if (!result) return res.status(400).json({ error: 'Decryption failed — wrong password or corrupt file' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/secure-document/:snsxHash', optionalAuth, (req: Request, res: Response) => {
    try {
      const result = getSecureDocumentByHash(req.params.snsxHash, req);
      if (!result) return res.status(404).json({ error: 'Document not found for this hash' });
      res.json(result);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.put('/documents/:docId/pdf-permission', authenticate, (req: Request, res: Response) => {
    try {
      const { enabled } = req.body;
      const ok = togglePdfDownloadPermission(req.params.docId, req.user!.id, enabled);
      if (!ok) return res.status(404).json({ error: 'Document not found' });
      const doc = getDocument(req.params.docId, req.user!.id);
      res.json({ allowPdfDownload: doc?.allowPdfDownload });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/documents/:docId/can-download-pdf', optionalAuth, (req: Request, res: Response) => {
    try {
      res.json({ allowed: canDownloadPDF(req.params.docId) });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  router.get('/activities', authenticate, (req: Request, res: Response) => {
    try {
      res.json(getAllUserActivities(req.user!.id));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  return router;
}
