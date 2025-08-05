import { Request, Response, NextFunction } from 'express';

export function checkAuthorization(apiKeys: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return res.status(401).json({ error: 'Authorization header missing' });
    }

    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
    
    if (!apiKeys.includes(token)) {
      return res.status(401).json({ error: 'Invalid API key' });
    }

    next();
  };
}