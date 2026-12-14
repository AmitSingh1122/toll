import React from 'react';
import { X, Lock, ShieldCheck, EyeOff, Server, Mail, CheckCircle2 } from 'lucide-react';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 relative max-h-[90vh] flex flex-col text-slate-800 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                प्राइवेसी पॉलिसी / Privacy Policy
              </h3>
              <p className="text-xs text-slate-500">
                आपकी गोपनीयता और डेटा सुरक्षा हमारी सर्वोच्च प्राथमिकता है (Data Privacy & Protection)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto py-4 space-y-4 text-xs sm:text-sm leading-relaxed text-slate-700 pr-1">
          {/* Highlight Banner */}
          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3.5 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-900 block font-bold text-xs sm:text-sm mb-1">
                100% सुरक्षित एवं निजी (Zero Sign-up, Zero Personal Tracking)
              </strong>
              <p className="text-xs text-slate-600">
                हमारा टूल उपयोग करने के लिए आपको किसी भी प्रकार का खाता बनाने, मोबाइल नंबर, पासवर्ड अथवा बैंक कार्ड विवरण देने की आवश्यकता नहीं है। आपकी सभी खोजें निजी और सुरक्षित हैं।
              </p>
            </div>
          </div>

          {/* Section 1: Information We Collect */}
          <div className="space-y-1.5">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>हम क्या जानकारी एकत्र करते हैं (Information We Collect)</span>
            </h4>
            <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
              <li>
                <strong>जीपीएस लोकेशन (Location Data):</strong> जब आप <em>"मेरी लोकेशन (GPS)"</em> बटन पर क्लिक करते हैं, तो आपका ब्राउज़र अनुमति मांगता है। यह लोकेशन केवल नजदीकी टोल प्लाजा खोजने अथवा आपके राज्य का फ्यूल रेट पहचानने के लिए उसी क्षण उपयोग की जाती है। हम आपकी लोकेशन स्टोर नहीं करते।
              </li>
              <li>
                <strong>सर्च इतिहास (Local Search History):</strong> आपके द्वारा खोजे गए प्रस्थान व गंतव्य स्थान केवल आपकी सुविधा हेतु आपके ब्राउज़र के <em>localStorage</em> में सुरक्षित रहते हैं।
              </li>
              <li>
                <strong>अनाम विज़िटर गणना (Anonymous Traffic Stats):</strong> सर्वर की क्षमता व लोड प्रबंधन के लिए केवल अनाम विज़िटर काउंट गिना जाता है, जिसमें कोई व्यक्तिगत पहचान शामिल नहीं होती।
              </li>
            </ul>
          </div>

          {/* Section 2: Cookies & Third-Party APIs */}
          <div className="space-y-1.5">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>तृतीय-पक्ष सेवाएं (Third-Party Services)</span>
            </h4>
            <p className="text-xs text-slate-600">
              सटीक मैप्स और सड़क रूटिंग प्रदर्शित करने के लिए हम Google Maps Platform और OpenStreetMap जैसी उद्योग-मानक सेवाओं का उपयोग करते हैं। ये सेवाएं अपने संबंधित गोपनीयता दिशानिर्देशों के तहत कार्य करती हैं। हम आपका कोई भी डेटा किसी विज्ञापन कंपनी या तीसरे पक्ष को कभी नहीं बेचते हैं।
            </p>
          </div>

          {/* Section 3: Compliance & Indian IT Act */}
          <div className="space-y-1.5">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>भारतीय डिजिटल डेटा सुरक्षा कानून (DPDP Act & IT Act 2000)</span>
            </h4>
            <p className="text-xs text-slate-600">
              यह पॉलिसी भारतीय सूचना प्रौद्योगिकी अधिनियम (Information Technology Act 2000) एवं डिजिटल पर्सनल डेटा प्रोटेक्शन (DPDP) दिशानिर्देशों के अनुरूप तैयार की गई है। उपयोगकर्ता अपने ब्राउज़र कैश को साफ़ करके किसी भी समय स्थानीय रूप से संग्रहीत डेटा हटा सकते हैं।
            </p>
          </div>

          {/* Section 4: Contact & Grievance */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="font-bold text-slate-900 text-xs block">संपर्क एवं शिकायत निवारण (Contact & Support)</span>
              <span className="text-[11px] text-slate-500">
                यदि आपके पास प्राइवेसी या डेटा संबंधी कोई प्रश्न या सुझाव हैं, तो हमसे संपर्क करें:
              </span>
            </div>
            <a
              href="mailto:carspace.in@gmail.com"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold text-xs transition cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-amber-400" />
              <span>carspace.in@gmail.com</span>
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between flex-shrink-0">
          <span className="text-[11px] text-slate-400">अंतिम संशोधन: अक्टूबर 2026</span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
          >
            बंद करें / Close Policy
          </button>
        </div>
      </div>
    </div>
  );
};
