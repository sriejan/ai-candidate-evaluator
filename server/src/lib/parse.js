import fs from 'fs';
import path from 'path';
// Import the library implementation directly to avoid index.js debug code
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import mammoth from 'mammoth';

export async function extractTextFromFile(filePath, mimeType, originalName) {
  const ext = (path.extname(originalName || '') || '').toLowerCase();
  try {
    if (mimeType === 'application/pdf' || ext === '.pdf') {
      const buf = fs.readFileSync(filePath);
      const data = await pdfParse(buf);
      return data.text || '';
    }
    if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === '.docx') {
      const buf = fs.readFileSync(filePath);
      const { value } = await mammoth.extractRawText({ buffer: buf });
      return value || '';
    }
    if (mimeType?.startsWith('text/') || ext === '.txt' || ext === '.md') {
      return fs.readFileSync(filePath, 'utf8');
    }
  } catch (e) {
    console.error('Failed to extract text:', e.message);
  }
  return '';
}
