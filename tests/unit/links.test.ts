import { it,expect } from 'vitest';
import { safeExternalUrl } from '../../src/content/links';
it.each(['https://example.com/','https://example.com/a?q=1#x'])('accepts %s',url=>expect(safeExternalUrl(url)).toBe(url));
it.each(['','javascript:alert(1)','data:text/html,<script>','http://example.com','//example.com','https://user:pass@example.com','https://',' https://example.com','https://example.com/\n','https://example.com/a b'])('rejects %s',url=>expect(safeExternalUrl(url)).toBeNull());
