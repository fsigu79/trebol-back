import { describe, expect, it } from 'vitest';
import type { QuoteRequest } from '../domain/quote-request.js';
import { buildQuoteRequestMail } from './quote-request-mail.js';

const request = (overrides: Partial<QuoteRequest> = {}): QuoteRequest =>
  ({
    id: 'a3b1c2d4-0000-4000-8000-000000000001',
    number: 4,
    reference: 'TR-00004',
    type: 'quote',
    status: 'new',
    firstName: 'Jane',
    lastName: 'Doe',
    company: 'Bloom & Co',
    email: 'jane@bloom.co',
    country: 'US',
    phone: '+13055550123',
    importsFromEcuador: true,
    message: 'Hi <b>team</b>\nNeed 20 boxes',
    createdAt: new Date('2026-12-23T10:00:00Z'),
    items: [
      {
        productId: null,
        productName: 'Freedom Rose',
        productSlug: 'freedom-rose',
        categoryName: 'Fresh-Cut Roses',
      },
      {
        productId: null,
        productName: 'Mix Box',
        productSlug: 'mix-box',
        categoryName: null,
      },
    ],
    ...overrides,
  }) as QuoteRequest;

describe('buildQuoteRequestMail', () => {
  it('has the reference and who sent it in the subject, and replies go to the customer', () => {
    const mail = buildQuoteRequestMail(request());
    expect(mail.subject).toBe(
      'New quote request TR-00004 · Jane Doe (Bloom & Co)',
    );
    expect(mail.replyTo).toBe('jane@bloom.co');
    expect(
      buildQuoteRequestMail(
        request({ type: 'contact', company: null, items: [] }),
      ).subject,
    ).toBe('New contact message TR-00004 · Jane Doe');
  });

  it('escapes what the customer typed', () => {
    const { html } = buildQuoteRequestMail(
      request({ firstName: '<script>x</script>' }),
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Hi &lt;b&gt;team&lt;/b&gt;');
    expect(html).toContain('Bloom &amp; Co');
  });

  it('lists the products, the country name and, with the admin URL, a link', () => {
    const mail = buildQuoteRequestMail(request(), 'https://admin.example.com');
    expect(mail.text).toContain('Country: United States');
    expect(mail.text).toContain('- Freedom Rose (Fresh-Cut Roses)');
    expect(mail.text).toContain('- Mix Box');
    expect(mail.html).toContain(
      'href="https://admin.example.com/quote-requests/a3b1c2d4-0000-4000-8000-000000000001"',
    );
    expect(buildQuoteRequestMail(request()).html).not.toContain('href=');
  });
});
