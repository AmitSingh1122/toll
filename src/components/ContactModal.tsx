import React, { useState } from 'react';
import {
  X,
  Mail,
  Send,
  Copy,
  Check,
  MessageSquarePlus,
  ExternalLink,
  CheckCircle2,
  MapPin,
  Sparkles,
} from 'lucide-react';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRouteLabel?: string;
}

type SuggestionCategory =
  | 'add_route_toll'
  | 'rate_correction'
  | 'new_feature'
  | 'general_inquiry';

const CONTACT_EMAIL = 'softspace.in@gmail.com';

const CATEGORY_OPTIONS: { id: SuggestionCategory; hindi: string; subjectTag: string }[] = [
  {
    id: 'add_route_toll',
    hindi: 'नया रूट / टोल जोड़ें',
    subjectTag: 'New Route / Toll Plaza Request',
  },
  {
    id: 'rate_correction',
    hindi: 'रेट / दूरी सुधारें',
    subjectTag: 'Toll / Fuel Rate Correction',
  },
  {
    id: 'new_feature',
    hindi: 'नया फ़ीचर सुझाव',
    subjectTag: 'New Feature Suggestion',
  },
  {
    id: 'general_inquiry',
    hindi: 'जानकारी / पूछताछ',
    subjectTag: 'General Inquiry',
  },
];

export const ContactModal: React.FC<ContactModalProps> = ({
  isOpen,
  onClose,
  currentRouteLabel,
}) => {
  const [category, setCategory] = useState<SuggestionCategory>('add_route_toll');
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [highwayOrCity, setHighwayOrCity] = useState('');
  const [message, setMessage] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  if (!isOpen) return null;

  const activeCategory =
    CATEGORY_OPTIONS.find((c) => c.id === category) || CATEGORY_OPTIONS[0];

  const buildSubjectAndBody = () => {
    const subject = `[Toll Calculator India] ${activeCategory.subjectTag}${
      highwayOrCity.trim() ? ` - ${highwayOrCity.trim()}` : ''
    }`;

    const lines = [
      `Category: ${activeCategory.hindi} (${activeCategory.subjectTag})`,
      senderName.trim() ? `Name: ${senderName.trim()}` : null,
      senderContact.trim() ? `Reply Contact: ${senderContact.trim()}` : null,
      highwayOrCity.trim() ? `Route / City / Highway: ${highwayOrCity.trim()}` : null,
      currentRouteLabel ? `Active Calculator Route: ${currentRouteLabel}` : null,
      '',
      'Suggestion / Message:',
      message.trim() || '(कृपया अपना संदेश यहाँ लिखें)',
    ].filter((line) => line !== null);

    return {
      subject,
      body: lines.join('\n'),
    };
  };

  const { subject, body } = buildSubjectAndBody();

  const mailtoUrl = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  const gmailComposeUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
    CONTACT_EMAIL
  )}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleCopyFullMessage = async () => {
    try {
      await navigator.clipboard.writeText(`To: ${CONTACT_EMAIL}\nSubject: ${subject}\n\n${body}`);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedNotice(true);
    window.location.href = mailtoUrl;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 relative max-h-[92vh] flex flex-col text-slate-800 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="contact-modal-title"
                className="font-extrabold text-slate-900 text-base sm:text-lg leading-tight"
              >
                संपर्क करें व सुझाव दें (Contact & Suggestions)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                कोई जानकारी चाहिए या नया टोल/रूट/फ़ीचर जुड़वाना हो तो हमें लिखें
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Close contact dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto py-4 space-y-4 pr-0.5">
          {/* Direct Email Box */}
          <div className="bg-slate-900 text-white rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-amber-300 font-bold uppercase tracking-wider flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" />
                <span>आधिकारिक ईमेल (Official Email)</span>
              </div>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-sm sm:text-base font-mono font-bold text-white hover:text-amber-300 transition break-all mt-0.5 inline-block"
              >
                {CONTACT_EMAIL}
              </a>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold transition cursor-pointer"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">कॉपी हो गया</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-amber-400" />
                    <span>ईमेल कॉपी करें</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Info Note */}
          <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              नया हाईवे रूट, टोल प्लाजा रेट अपडेट, CNG/EV स्टेशन, या किसी नई सुविधा के लिए नीचे अपना सुझाव लिखकर सीधे <strong>{CONTACT_EMAIL}</strong> पर भेजें।
            </p>
          </div>

          {/* Suggestion Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Category Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                विषय चुनें (Topic / Category)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {CATEGORY_OPTIONS.map((item) => {
                  const active = category === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCategory(item.id)}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-bold text-left transition cursor-pointer ${
                        active
                          ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-amber-50'
                      }`}
                    >
                      {item.hindi}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  आपका नाम (Name)
                </label>
                <input
                  id="contact-name"
                  type="text"
                  placeholder="जैसे: Rahul Sharma"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs sm:text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-reply"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  आपका ईमेल या मोबाइल (वैकल्पिक)
                </label>
                <input
                  id="contact-reply"
                  type="text"
                  placeholder="ताकि हम आपको जवाब दे सकें"
                  value={senderContact}
                  onChange={(e) => setSenderContact(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs sm:text-sm text-slate-900"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-route"
                className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                <span>शहर, टोल प्लाजा या हाईवे का नाम (Route / Highway)</span>
              </label>
              <input
                id="contact-route"
                type="text"
                placeholder="जैसे: Delhi - Mumbai Expressway या नया टोल प्लाजा नाम"
                value={highwayOrCity}
                onChange={(e) => setHighwayOrCity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs sm:text-sm text-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                आपका सुझाव / जानकारी (Suggestion or Message) <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="contact-message"
                required
                rows={3}
                placeholder="कृपया विस्तार से लिखें — क्या जानकारी चाहिए या कौन-सा नया रूट/टोल/फ़ीचर जोड़ना है..."
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (submittedNotice) setSubmittedNotice(false);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs sm:text-sm text-slate-900 resize-y"
              />
            </div>

            {submittedNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  आपका ईमेल ड्राफ्ट तैयार है। यदि आपका डिफ़ॉल्ट ईमेल ऐप नहीं खुला, तो नीचे <strong>"Gmail में भेजें"</strong> या <strong>"संदेश कॉपी करें"</strong> बटन का उपयोग करें।
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>ईमेल ऐप से भेजें</span>
              </button>

              <a
                href={gmailComposeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-bold transition shadow-xs"
              >
                <Mail className="w-4 h-4" />
                <span>Gmail में भेजें</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <button
              type="button"
              onClick={handleCopyFullMessage}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-semibold transition cursor-pointer"
            >
              {copiedMessage ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">पूरा संदेश व ईमेल पता कॉपी हो गया!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>पूरा संदेश कॉपी करें ({CONTACT_EMAIL})</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
