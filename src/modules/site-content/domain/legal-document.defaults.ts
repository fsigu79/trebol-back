import type {
  LegalDocumentContent,
  LegalDocumentKind,
} from './legal-document.js';

/**
 * Textos del diseño de Figma: es lo que muestra el sitio hasta que se editen en el admin.
 * Lo que va entre corchetes ([privacy email]…) son datos que la empresa tiene que completar;
 * la fecha de actualización (null) se elige en el admin.
 */
export const DEFAULT_LEGAL_CONTENT: Record<
  LegalDocumentKind,
  LegalDocumentContent
> = {
  'privacy-policy': {
    title: 'Privacy Policy',
    subtitle: 'How Trébol Roses collects, uses and protects your information.',
    lastUpdated: null,
    sections: [
      {
        title: 'Who We Are',
        body: 'Trébol Roses ([registered company name], [tax ID / RUC]) is a flower farm and exporter located in a valley 40 km north of Cuenca, Ecuador, at [registered address]. We are the controller responsible for the personal information described in this policy.\n\nFor any question about this policy or your personal information, contact us at [privacy email].',
      },
      {
        title: 'Scope of This Policy',
        body: 'This policy applies to personal information we collect through trebolroses.com and through our business relationship with importers, distributors and wholesalers, including email, WhatsApp, phone and our customer application form.',
      },
      {
        title: 'Information We Collect',
        body: "Information you give us through our website. When you complete our contact form or submit a quote request, we collect your first and last name, company, country, email address, phone number, whether you already import flowers from Ecuador, the products in your quote list and any message you include.\n\nInformation you give us as a customer. When you complete our customer application form, we collect your company's details, tax identification number, contact information for purchasing and accounts payable, information about owners or directors, trade references, banking details and freight forwarder information.\n\nCommunications. We keep records of the emails, WhatsApp messages and calls we exchange with you.\n\nInformation collected automatically. When you visit our website, we may collect technical information such as your IP address, browser type, device, pages visited and approximate location, through cookies and similar technologies. See section 11.",
      },
      {
        title: 'How We Use Your Information',
        body: 'We use your personal information to:\n\n- Respond to your inquiries and prepare quotes, which are steps you request before entering into a business relationship with us.\n- Review your customer application, set up your account and evaluate credit terms, as part of entering into and performing our commercial agreement.\n- Process orders, coordinate deliveries with your freight forwarder and issue invoices, to perform our agreement with you.\n- Send you relevant business information, such as prebook dates and product availability, based on our legitimate interest in maintaining our commercial relationship. You can opt out at any time.\n- Improve our website, understand how it is used and measure the performance of our advertising, with your consent where required.\n- Comply with our legal obligations, including tax, accounting and export requirements.\n\nWe do not sell your personal information, and we do not use it for automated decision-making that produces legal or similarly significant effects for you.',
      },
      {
        title: 'Who We Share Your Information With',
        body: 'We only share your personal information when necessary, with:\n\n- Freight forwarders and logistics providers involved in your shipments.\n- Service providers that support our operations, such as website hosting, email, messaging, analytics and advertising providers, under obligations to protect your information.\n- Banks and payment providers that process payments.\n- Professional advisors, such as accountants and lawyers.\n- Public authorities, when required by law.',
      },
      {
        title: 'International Transfers',
        body: 'We are based in Ecuador, and some of our service providers may process information in other countries. When your information is transferred outside your country, we take steps to ensure it receives an appropriate level of protection, as required by applicable law.',
      },
      {
        title: 'How Long We Keep Your Information',
        body: 'We keep your personal information only as long as necessary for the purposes described in this policy. Inquiry and quote information is kept for [period] after our last contact. Customer information is kept for the duration of our business relationship and afterwards for the period required by tax and accounting laws.',
      },
      {
        title: 'How We Protect Your Information',
        body: 'Trébol Roses takes technical and organizational steps, suited to the type of information involved, to prevent its loss, misuse or unauthorized access. We ask that banking details and other sensitive information be shared only through the channels our sales team indicates.',
      },
      {
        title: 'Your Rights',
        body: 'Depending on the law that applies to you, you have the right to:\n\n- Access the personal information we hold about you.\n- Correct or update inaccurate information.\n- Request the deletion of your information.\n- Object to or request the restriction or suspension of its processing.\n- Receive your information in a portable format.\n- Withdraw your consent at any time, where processing is based on consent.\n- Not be subject to decisions based solely on automated processing.\n\nTo exercise these rights, contact us at [privacy email]. We will respond within the time required by applicable law.',
      },
      {
        title: 'Complaints',
        body: "If you believe your information has been handled improperly, please contact us first so we can address it. You may also file a complaint with Ecuador's Superintendence of Personal Data Protection (Superintendencia de Protección de Datos Personales) or, if you are in the European Union, with the data protection authority of your country.",
      },
      {
        title: 'Cookies and Advertising',
        body: 'Our website uses cookies that are necessary for it to work. With your consent, we may also use:\n\n- Analytics cookies, to understand how visitors use our site.\n- Advertising technologies, such as the Meta Pixel and Google Ads tags, to measure the performance of our campaigns and show relevant ads on other platforms.\n\nThese non-essential cookies are only activated after you accept them. You can change your preferences at any time through Cookie Settings, at the bottom of every page. We do not sell your personal information.',
      },
      {
        title: 'Links to Other Websites',
        body: 'Our website may link to other sites, such as social media platforms. Their privacy practices are governed by their own policies.',
      },
      {
        title: 'Children',
        body: 'Our website and services are intended for businesses and are not directed at minors. We do not knowingly collect personal information from children.',
      },
      {
        title: 'Changes to This Policy',
        body: 'We may update this policy to reflect changes in our practices or legal requirements. The date at the top of this page shows when it was last updated.',
      },
      {
        title: 'Contact Us',
        body: 'Trébol Roses [Registered address] Email: [privacy email] WhatsApp: +593 99 869 8662',
      },
    ],
  },
  'terms-of-use': {
    title: 'Terms of Use',
    subtitle: 'The terms that apply when you use the Trébol Roses website.',
    lastUpdated: null,
    sections: [
      {
        title: 'About These Terms',
        body: 'These Terms of Use set the rules for visiting trebolroses.com, the website of [registered company name] ("Trébol Roses", "we", "us"), [tax ID / RUC], located at [registered address], Ecuador. Using the website means you accept them.',
      },
      {
        title: 'Purpose of the Website',
        body: 'This website provides information about Trébol Roses, our farm and our products, and allows importers, distributors and wholesalers to contact us and request quotes. Products cannot be purchased directly through the website.',
      },
      {
        title: 'Product Information',
        body: 'We work to keep product information accurate and current. Our photographs show each product as faithfully as possible, but the color on your screen can differ from the actual flower, and there is natural variation between stems and harvests. Varieties, stem lengths, packing options and availability may change without notice.',
      },
      {
        title: 'Quotes and Commercial Terms',
        body: 'The information on this website and the quotes we provide are not binding offers. An order is only confirmed when our sales team accepts it in writing. Prices, Incoterms, payment, credit, delivery and claims are governed by the quote, our commercial agreement with each customer and our applicable terms of sale, not by these Terms of Use.',
      },
      {
        title: 'Information You Provide',
        body: 'When you complete a form or contact us, you agree to provide accurate and complete information and to have the authority to share it on behalf of your company. We handle your personal information as described in our [Privacy Policy](/privacy-policy).',
      },
      {
        title: 'Acceptable Use',
        body: "You agree to use this website only for lawful business purposes. You must not:\n\n- Interfere with the website's operation or security.\n- Attempt to gain unauthorized access to any part of the website or its systems.\n- Use automated tools to copy or extract content from the website.\n- Submit false information or impersonate another person or company.",
      },
      {
        title: 'Intellectual Property',
        body: 'Trébol Roses owns, or is licensed to use, the text, photographs, catalogs, logos and design of this website, which are protected by intellectual property laws. You are welcome to view and download our catalogs to evaluate our products for your business. Using these materials in any other way, including copying them for commercial purposes, requires our prior written permission.',
      },
      {
        title: 'Links to Other Websites',
        body: 'Some pages link to external sites, such as our social media profiles. Those sites have their own content and policies, which Trébol Roses does not control. Links are provided for convenience only.',
      },
      {
        title: 'Disclaimer',
        body: 'This website and its content are provided "as is" for general information. To the extent permitted by law, we do not guarantee that the website will be uninterrupted, error-free or free of harmful components.',
      },
      {
        title: 'Limitation of Liability',
        body: 'To the extent permitted by law, Trébol Roses is not liable for any indirect or consequential loss arising from your use of this website or from reliance on its content. Nothing in these terms limits liability that cannot be limited under applicable law.',
      },
      {
        title: 'Changes to These Terms',
        body: 'We may update these terms to reflect changes to our website or legal requirements. The date at the top of this page shows when they were last updated. We recommend reviewing them periodically.',
      },
      {
        title: 'Governing Law and Jurisdiction',
        body: 'These terms are governed by the laws of the Republic of Ecuador. Any dispute related to them will be submitted to the competent courts of [city], Ecuador.',
      },
      {
        title: 'Questions',
        body: 'Questions about these terms can be sent to ventas@trebolroses.com or through our [Contact page](/contact).',
      },
    ],
  },
};
