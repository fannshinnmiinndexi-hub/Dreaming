import DOMPurify from 'dompurify';
import { renderMarkdown } from '../look/md.js';

export const md = text => DOMPurify.sanitize(renderMarkdown(String(text || '')));
