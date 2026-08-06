import { Router, Request, Response } from 'express';
import multer from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { authenticate } from '../middleware/auth';
import { encodeImage, decodeImage } from '../services/steganography';

const router = Router();

const UPLOAD_DIR = path.resolve(__dirname, '../../data/stego/upload');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true, mode: 0o700 });
}

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
});

router.post('/encode', authenticate, upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'payloadFile', maxCount: 1 },
]), async (req: Request, res: Response) => {
  try {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    const imageFile = files?.['image']?.[0];
    if (!imageFile) {
      res.status(400).json({ error: 'Cover image is required' });
      return;
    }

    const password = req.body.password as string;
    if (!password || password.length < 4) {
                              
      try { fs.unlinkSync(imageFile.path); } catch {}
      res.status(400).json({ error: 'Password is required (minimum 4 characters)' });
      return;
    }

    let payloadBuffer: Buffer;
    let payloadType: 'text' | 'file';
    let fileName: string | undefined;

    const payloadFile = files?.['payloadFile']?.[0];
    const textPayload = req.body.text as string;

    if (payloadFile) {
      payloadBuffer = fs.readFileSync(payloadFile.path);
      payloadType = 'file';
      fileName = payloadFile.originalname;
                                       
      try { fs.unlinkSync(payloadFile.path); } catch {}
    } else if (textPayload && textPayload.trim().length > 0) {
      payloadBuffer = Buffer.from(textPayload, 'utf-8');
      payloadType = 'text';
    } else {
      try { fs.unlinkSync(imageFile.path); } catch {}
      res.status(400).json({ error: 'Either text or a payload file is required' });
      return;
    }

    if (payloadBuffer.length === 0) {
      try { fs.unlinkSync(imageFile.path); } catch {}
      res.status(400).json({ error: 'Payload cannot be empty' });
      return;
    }

    const result = await encodeImage(imageFile.path, payloadBuffer, payloadType, password, fileName);

    try { fs.unlinkSync(imageFile.path); } catch {}

    const b64 = result.stegoBuffer.toString('base64');
    res.json({
      status: 'encoded',
      imageBase64: b64,
      mimeType: 'image/png',
      originalName: `stego_${Date.now()}.png`,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/decode', authenticate, upload.fields([
  { name: 'image', maxCount: 1 },
]), async (req: Request, res: Response) => {
  try {
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    const imageFile = files?.['image']?.[0];
    if (!imageFile) {
      res.status(400).json({ error: 'Stego image is required' });
      return;
    }

    const password = req.body.password as string;
    if (!password || password.length < 4) {
      try { fs.unlinkSync(imageFile.path); } catch {}
      res.status(400).json({ error: 'Password is required (minimum 4 characters)' });
      return;
    }

    const result = await decodeImage(imageFile.path, password);

    try { fs.unlinkSync(imageFile.path); } catch {}

    if (result.type === 'file' && result.fileBuffer) {
      const b64 = result.fileBuffer.toString('base64');
      res.json({
        status: 'decoded',
        type: 'file',
        fileBase64: b64,
        fileName: result.fileName || 'hidden_file',
      });
    } else {
      res.json({
        status: 'decoded',
        type: 'text',
        text: result.text || '',
      });
    }
  } catch (err: any) {
                       
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    if (files?.['image']?.[0]) {
      try { fs.unlinkSync(files['image'][0].path); } catch {}
    }
    res.status(400).json({ error: err.message });
  }
});

export { router as steganographyRoutes };
