import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import * as secmail from '../services/secmail';

const router = Router();

router.get('/accounts', authenticate, (req: Request, res: Response) => {
  const accounts = secmail.getAccounts(req.user!.id);
  res.json({ accounts });
});

router.get('/accounts/:id', authenticate, (req: Request, res: Response) => {
  const account = secmail.getAccount(req.params.id);
  if (!account || account.userId !== req.user!.id) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  res.json({ account });
});

router.post('/connect/imap', authenticate, async (req: Request, res: Response) => {
  try {
    const { email, password, host, port } = req.body;
    if (!email || !password || !host || !port) {
      res.status(400).json({ error: 'email, password, host, and port required' });
      return;
    }
    const account = await secmail.connectImap(req.user!.id, email, password, host, parseInt(port));
    res.json({ status: 'connected', account });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/oauth/check', authenticate, (_req: Request, res: Response) => {
  res.json(secmail.checkOAuthConfig());
});

router.post('/connect/oauth-url', authenticate, (req: Request, res: Response) => {
  const { provider, redirectUri } = req.body;
  if (!provider || !redirectUri) {
    res.status(400).json({ error: 'provider and redirectUri required' });
    return;
  }
  let url: string | null = null;
  if (provider === 'gmail') {
    url = secmail.getGoogleOAuthUrl(redirectUri);
    if (!url) {
      res.status(400).json({
        error: 'Gmail OAuth not configured',
        code: 'OAUTH_NOT_CONFIGURED',
        hint: 'Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET to .env, or connect via IMAP with an App Password',
        imapSettings: { host: secmail.GMAIL_IMAP_HOST, port: secmail.GMAIL_IMAP_PORT },
      });
      return;
    }
  } else if (provider === 'outlook') {
    url = secmail.getMicrosoftOAuthUrl(redirectUri);
    if (!url) {
      res.status(400).json({
        error: 'Outlook OAuth not configured',
        code: 'OAUTH_NOT_CONFIGURED',
        hint: 'Add MSFT_OAUTH_CLIENT_ID and MSFT_OAUTH_CLIENT_SECRET to .env, or connect via IMAP with an App Password',
        imapSettings: { host: secmail.OUTLOOK_IMAP_HOST, port: secmail.OUTLOOK_IMAP_PORT },
      });
      return;
    }
  } else {
    res.status(400).json({ error: 'Invalid provider. Use gmail or outlook.' });
    return;
  }
  res.json({ url });
});

router.post('/connect/oauth', authenticate, async (req: Request, res: Response) => {
  try {
    const { email, provider, code, redirectUri } = req.body;
    if (!email || !provider || !code || !redirectUri) {
      res.status(400).json({ error: 'email, provider, code, and redirectUri required' });
      return;
    }
    const account = await secmail.connectOAuth(req.user!.id, email, provider, code, redirectUri);
    res.json({ status: 'connected', account });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/disconnect/:id', authenticate, (req: Request, res: Response) => {
  const account = secmail.getAccount(req.params.id);
  if (!account || account.userId !== req.user!.id) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  secmail.disconnectAccount(req.params.id);
  res.json({ status: 'disconnected' });
});

router.get('/emails/:accountId', authenticate, (req: Request, res: Response) => {
  const account = secmail.getAccount(req.params.accountId);
  if (!account || account.userId !== req.user!.id) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 50;
  const emails = secmail.getEmails(req.params.accountId, page, limit);
  res.json({ emails, page, limit });
});

router.post('/fetch/:accountId', authenticate, async (req: Request, res: Response) => {
  const account = secmail.getAccount(req.params.accountId);
  if (!account || account.userId !== req.user!.id) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  try {
    const emails = await secmail.fetchEmails(req.params.accountId);
    res.json({ status: 'fetched', count: emails.length, emails });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/analyze/:accountId/:emailId', authenticate, async (req: Request, res: Response) => {
  const account = secmail.getAccount(req.params.accountId);
  if (!account || account.userId !== req.user!.id) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  const report = await secmail.analyzeEmail(req.params.accountId, req.params.emailId);
  if (!report) {
    res.status(404).json({ error: 'Email not found' });
    return;
  }
  res.json({ report });
});

router.get('/summary', authenticate, (req: Request, res: Response) => {
  const summaries = secmail.getAccountSummary(req.user!.id);
  res.json({ summaries });
});

export { router as secmailRoutes };
