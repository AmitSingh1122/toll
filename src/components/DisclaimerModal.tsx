import React from 'react';
import { X, AlertTriangle, ShieldAlert, FileText, CheckCircle2, Phone, ExternalLink } from 'lucide-react';

interface DisclaimerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DisclaimerModal: React.FC<DisclaimerModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 relative max-h-[90vh] flex flex-col text-slate-800 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
              <ShieldAlert className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                डिस्क्लेमर / Disclaimer
              </h3>
              <p className="text-xs text-slate-500">
                नियम, शर्तें एवं सूचनात्मक अस्वीकरण (Terms & Informational Disclaimer)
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
          {/* Box 1: Independent Informational Utility */}
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 block font-bold text-xs sm:text-sm mb-1">
                  स्वतंत्र सूचनात्मक सेवा (Independent Travel & Toll Estimator Utility)
                </strong>
                <p className="text-xs text-slate-600">
                  यह पोर्टल (<strong>India Toll & Trip Calculator</strong>) वाहन चालकों, ट्रांसपोर्टरों व पर्यटकों की यात्रा योजना को आसान बनाने के लिए बनाया गया एक स्वतंत्र सूचनात्मक साधन है। यह भारतीय राष्ट्रीय राजमार्ग प्राधिकरण (<strong>NHAI</strong>), सड़क परिवहन एवं राजमार्ग मंत्रालय (<strong>MoRTH</strong>), <strong>NPCI</strong>, <strong>IHMCL</strong> या किसी भी राज्य सड़क विकास निगम की आधिकारिक वेबसाइट नहीं है।
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Toll Rates & Fee Variations */}
          <div className="space-y-1.5">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>टोल टैक्स एवं दरों में अंतर (Toll Fare Variations)</span>
            </h4>
            <p className="text-xs text-slate-600">
              वेबसाइट पर प्रदर्शित टोल दरें NHAI, राज्य एक्सप्रेसवे (जैसे YEIDA, UPEIDA, MSRDC) के आधिकारिक गजट अधिसूचनाओं और मानक FASTag दरों पर आधारित हैं। हालांकि, निम्नलिखित कारणों से वास्तविक टोल प्लाजा पर दरों में मामूली अंतर हो सकता है:
            </p>
            <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
              <li>थोक मूल्य सूचकांक (WPI) के आधार पर NHAI द्वारा प्रतिवर्ष (1 अप्रैल / 1 सितंबर) किए जाने वाले नियमित संशोधन।</li>
              <li>कमर्शियल वाहनों का वजन, ओवरलोडिंग पेनल्टी या एक्सल संख्या में परिवर्तन।</li>
              <li>स्थानीय नगर निगम टोल (जैसे दिल्ली MCD सेस/टोल टैक्स) या राज्य सीमा प्रविष्टि कर।</li>
              <li>रूट डायवर्जन, निर्माण कार्य या अस्थायी टोल छूट।</li>
            </ul>
          </div>

          {/* Section 3: Fuel Cost & Estimates */}
          <div className="space-y-1.5">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>ईंधन मूल्य व माइलेज गणना (Fuel Rates & Mileage Estimates)</span>
            </h4>
            <p className="text-xs text-slate-600">
              ईंधन (पेट्रोल, डीजल, सीएनजी व EV) के भाव संबंधित राज्य/शहर के तेल विपणन कंपनियों (IOCL, BPCL, HPCL) के दैनिक भावों पर आधारित हैं। यात्रा का ईंधन खर्च केवल अनुमानित है जो आपकी गाड़ी के वास्तविक ड्राइविंग पैटर्न, ट्रैफिक की स्थिति, एसी के इस्तेमाल व वाहन के रखरखाव के आधार पर भिन्न हो सकता है।
            </p>
          </div>

          {/* Section 4: Emergency Assistance */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="font-bold text-slate-900 text-xs block">हाईवे इमरजेंसी व दुर्घटना हेल्पलाइन (Emergency Assistance)</span>
              <span className="text-[11px] text-slate-500">
                राष्ट्रीय राजमार्गों पर किसी भी आपात स्थिति या क्रेन सहायता के लिए 1033 पर संपर्क करें।
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 px-3 py-1.5 bg-amber-600 text-white rounded-lg font-bold text-xs">
              <Phone className="w-3.5 h-3.5" />
              <span>NHAI हेल्प: 1033 (Toll Free)</span>
            </div>
          </div>

          {/* Section 5: Limitation of Liability */}
          <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            <strong>दायित्व की सीमा (Limitation of Liability):</strong> किसी भी परिस्थिति में यह वेबसाइट, इसके संचालक अथवा डेवलपर्स किसी भी अप्रत्यक्ष, आकस्मिक या परिणामी नुकसान (जैसे यात्रा में देरी, रूट पर अप्रत्याशित डायवर्जन अथवा टोल शुल्क में अंतर) के लिए उत्तरदायी नहीं होंगे। यात्रा शुरू करने से पहले यात्री अपनी समझ और आवश्यकता अनुसार आधिकारिक स्रोतों से पुष्टि करने के लिए स्वतंत्र हैं।
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between flex-shrink-0">
          <span className="text-[11px] text-slate-400">अंतिम अपडेट: अक्टूबर 2026</span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
          >
            समझ गया / I Understand
          </button>
        </div>
      </div>
    </div>
  );
};
