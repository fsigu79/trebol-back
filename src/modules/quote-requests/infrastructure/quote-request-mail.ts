import type { QuoteRequest } from '../domain/quote-request.js';

/** The notification email for a new request: subject, HTML (escaped) and plain text. */
export interface QuoteRequestMail {
  subject: string;
  html: string;
  text: string;
  replyTo: string;
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c]);

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
function countryName(code: string): string {
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Everything the customer typed is escaped: the form is public. `adminUrl` (optional) adds
 * a link to the request in the admin.
 */
export function buildQuoteRequestMail(
  request: QuoteRequest,
  adminUrl?: string,
): QuoteRequestMail {
  const isQuote = request.type === 'quote';
  const name = `${request.firstName} ${request.lastName}`.trim();
  const who = request.company ? `${name} (${request.company})` : name;
  const subject = `${isQuote ? 'New quote request' : 'New contact message'} ${request.reference} · ${who}`;
  const link = adminUrl ? `${adminUrl}/quote-requests/${request.id}` : null;

  const fields: [string, string][] = [
    ['Name', name],
    ['Company', request.company ?? '—'],
    ['Email', request.email],
    ['Phone', request.phone],
    ['Country', countryName(request.country)],
    ['Imports from Ecuador', request.importsFromEcuador ? 'Yes' : 'No'],
  ];
  const products = request.items.map((item) =>
    item.categoryName
      ? `${item.productName} (${item.categoryName})`
      : item.productName,
  );

  const cell = 'padding:4px 12px 4px 0;vertical-align:top';
  const html = [
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#3d3d3d">`,
    `<h2 style="margin:0 0 16px;color:#a01272">${escape(isQuote ? 'New quote request' : 'New contact message')} ${escape(request.reference)}</h2>`,
    `<table style="border-collapse:collapse">`,
    ...fields.map(
      ([label, value]) =>
        `<tr><td style="${cell};color:#737373">${escape(label)}</td><td style="${cell}">${escape(value)}</td></tr>`,
    ),
    `</table>`,
    products.length
      ? `<h3 style="margin:20px 0 8px">Products (${products.length})</h3><ul style="margin:0;padding-left:20px">${products.map((p) => `<li>${escape(p)}</li>`).join('')}</ul>`
      : '',
    request.message
      ? `<h3 style="margin:20px 0 8px">Message</h3><p style="margin:0;white-space:pre-line">${escape(request.message)}</p>`
      : '',
    link
      ? `<p style="margin:24px 0 0"><a href="${escape(link)}" style="color:#a01272">Open it in Trébol Admin</a></p>`
      : '',
    `<p style="margin:24px 0 0;font-size:12px;color:#737373">Reply to this email to answer ${escape(name)} directly.</p>`,
    `</div>`,
  ].join('');

  const text = [
    `${isQuote ? 'New quote request' : 'New contact message'} ${request.reference}`,
    '',
    ...fields.map(([label, value]) => `${label}: ${value}`),
    ...(products.length
      ? ['', `Products (${products.length}):`, ...products.map((p) => `- ${p}`)]
      : []),
    ...(request.message ? ['', 'Message:', request.message] : []),
    ...(link ? ['', `Open it in Trébol Admin: ${link}`] : []),
  ].join('\n');

  return { subject, html, text, replyTo: request.email };
}
