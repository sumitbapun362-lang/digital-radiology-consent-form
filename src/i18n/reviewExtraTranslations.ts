import { LanguageCode } from '../types/consent';

export interface ReviewExtraTranslation {
  stepReviewLabel: string;
  languageLabel: string;
  videoAckLabel: string;
  fastingQuestion: string;
  notAnswered: string;
  mriDeclarationHeading: string;
  mriDeclarationTemplate: string;
  mriAck2: string;
}

export const REVIEW_EXTRA_TRANSLATIONS: Record<LanguageCode, ReviewExtraTranslation> = {
  en: {
    stepReviewLabel: 'Step 2: Consent Form Review',
    languageLabel: 'Language:',
    videoAckLabel:
      'I have watched the animated video explanation and understood the procedure and risks.',
    fastingQuestion: '3. Fasting completed before procedure?',
    notAnswered: 'Not answered',
    mriDeclarationHeading: 'MRI Patient Declaration & Voluntary Consent',
    mriDeclarationTemplate:
      'I {signer} hereby declare that the {procedure} MRI scan for {patient} (UHID: {uhid}) has been explained to me in a language I understand. Undergoing MRI is voluntary, I have the right to withdraw consent before the examination, and I sign willingly to undergo this procedure.',
    mriAck2:
      'I have read the MRI Patient Declaration above, clarified any doubts, and voluntarily consent to undergo the MRI procedure (understanding my right to withdraw consent before the scan).',
  },
  hi: {
    stepReviewLabel: 'चरण 2: सहमति पत्र की समीक्षा',
    languageLabel: 'भाषा:',
    videoAckLabel: 'मैंने एनिमेटेड वीडियो स्पष्टीकरण देख लिया है और प्रक्रिया तथा जोखिमों को समझ लिया है।',
    fastingQuestion: '3. क्या प्रक्रिया से पहले उपवास (खाली पेट) पूरा किया गया?',
    notAnswered: 'उत्तर नहीं दिया गया',
    mriDeclarationHeading: 'MRI रोगी घोषणा और स्वैच्छिक सहमति',
    mriDeclarationTemplate:
      'मैं {signer} यह घोषणा करता/करती हूँ कि {patient} (UHID: {uhid}) के लिए {procedure} MRI स्कैन मुझे मेरी समझ आने वाली भाषा में समझा दिया गया है। MRI कराना स्वैच्छिक है, मुझे जांच से पहले सहमति वापस लेने का अधिकार है और मैं अपनी इच्छा से यह प्रक्रिया कराने की सहमति देता/देती हूँ।',
    mriAck2:
      'मैंने ऊपर दी गई MRI रोगी घोषणा पढ़ ली है, अपने सभी संदेह दूर कर लिए हैं और स्वेच्छा से MRI प्रक्रिया कराने की सहमति देता/देती हूँ।',
  },
  or: {
    stepReviewLabel: 'ପର୍ଯ୍ୟାୟ 2: ସମ୍ମତି ପତ୍ର ସମୀକ୍ଷା',
    languageLabel: 'ଭାଷା:',
    videoAckLabel: 'ମୁଁ ଆନିମେଟେଡ୍ ଭିଡିଓ ବୁଝାମଣା ଦେଖିଛି ଏବଂ ପ୍ରକ୍ରିୟା ଓ ବିପଦଗୁଡ଼ିକୁ ବୁଝିଛି।',
    fastingQuestion: '3. ପ୍ରକ୍ରିୟା ପୂର୍ବରୁ ଉପବାସ (ଖାଲି ପେଟ) ସମ୍ପୂର୍ଣ୍ଣ ହୋଇଛି କି?',
    notAnswered: 'ଉତ୍ତର ଦିଆଯାଇନାହିଁ',
    mriDeclarationHeading: 'MRI ରୋଗୀ ଘୋଷଣା ଏବଂ ସ୍ୱେଚ୍ଛାକୃତ ସମ୍ମତି',
    mriDeclarationTemplate:
      'ମୁଁ {signer} ଘୋଷଣା କରୁଛି ଯେ {patient} (UHID: {uhid}) ଙ୍କ ପାଇଁ {procedure} MRI ସ୍କାନ୍ ମୋତେ ମୁଁ ବୁଝୁଥିବା ଭାଷାରେ ବୁଝାଇ ଦିଆଯାଇଛି। MRI ସ୍ୱେଚ୍ଛାକୃତ, ପରୀକ୍ଷା ପୂର୍ବରୁ ସମ୍ମତି ଫେରାଇ ନେବାର ମୋର ଅଧିକାର ଅଛି ଏବଂ ମୁଁ ନିଜ ଇଚ୍ଛାରେ ସମ୍ମତି ଦେଉଛି।',
    mriAck2:
      'ମୁଁ ଉପରୋକ୍ତ MRI ରୋଗୀ ଘୋଷଣା ପଢ଼ିଛି, ସମସ୍ତ ସନ୍ଦେହ ଦୂର କରିଛି ଏବଂ ସ୍ୱେଚ୍ଛାରେ MRI ପରୀକ୍ଷା ପାଇଁ ସମ୍ମତି ଦେଉଛି।',
  },
  te: {
    stepReviewLabel: 'దశ 2: సమ్మతి పత్రం సమీక్ష',
    languageLabel: 'భాష:',
    videoAckLabel: 'నేను యానిమేటెడ్ వీడియో వివరణను చూసి ప్రక్రియ మరియు ప్రమాదాలను అర్థం చేసుకున్నాను.',
    fastingQuestion: '3. ప్రక్రియకు ముందు ఉపవాసం పూర్తయిందా?',
    notAnswered: 'సమాధానం ఇవ్వలేదు',
    mriDeclarationHeading: 'MRI రోగి ప్రకటన మరియు స్వచ్ఛంద సమ్మతి',
    mriDeclarationTemplate:
      '{patient} (UHID: {uhid}) కోసం {procedure} MRI స్కాన్ గురించి నాకు అర్థమయ్యే భాషలో వివరించబడిందని నేను {signer} ప్రకటిస్తున్నాను. MRI స్వచ్ఛందమైనది, పరీక్షకు ముందు సమ్మతిని ఉపసంహరించుకునే హక్కు నాకు ఉంది మరియు నేను ఇష్టపూర్వకంగా సంతకం చేస్తున్నాను.',
    mriAck2:
      'నేను పై MRI రోగి ప్రకటనను చదివాను, అన్ని సందేహాలను నివృత్తి చేసుకున్నాను మరియు స్వచ్ఛందంగా MRI చేయించుకోవడానికి సమ్మతిస్తున్నాను.',
  },
  ta: {
    stepReviewLabel: 'படி 2: ஒப்புதல் படிவம் மதிப்பாய்வு',
    languageLabel: 'மொழி:',
    videoAckLabel: 'அனிமேஷன் வீடியோ விளக்கத்தைப் பார்த்து செயல்முறை மற்றும் அபாயங்களைப் புரிந்துகொண்டேன்.',
    fastingQuestion: '3. பரிசோதனைக்கு முன் உண்ணாவிரதம் (வெறும் வயிறு) நிறைவடைந்ததா?',
    notAnswered: 'பதிலளிக்கப்படவில்லை',
    mriDeclarationHeading: 'MRI நோயாளர் உறுதிமொழி மற்றும் தன்னார்வ ஒப்புதல்',
    mriDeclarationTemplate:
      '{patient} (UHID: {uhid}) அவர்களுக்கான {procedure} MRI ஸ்கேன் எனக்குப் புரியும் மொழியில் விளக்கப்பட்டுள்ளது என்று நான் {signer} அறிவிக்கிறேன். MRI தன்னார்வமானது, பரிசோதனைக்கு முன் ஒப்புதலைத் திரும்பப் பெறும் உரிமை எனக்கு உள்ளது.',
    mriAck2:
      'மேலே உள்ள MRI நோயாளர் உறுதிமொழியைப் படித்து, சந்தேகங்களைத் தீர்த்து, தன்னார்வமாக MRI பரிசோதனைக்குச் சம்மதிக்கிறேன்.',
  },
  bn: {
    stepReviewLabel: 'ধাপ ২: সম্মতি পত্র পর্যালোচনা',
    languageLabel: 'ভাষা:',
    videoAckLabel: 'আমি অ্যানিমেটেড ভিডিও ব্যাখ্যাটি দেখেছি এবং পদ্ধতি ও ঝুঁকিগুলো বুঝেছি।',
    fastingQuestion: '3. পরীক্ষার আগে উপবাস (খালি পেট) সম্পন্ন হয়েছে কি?',
    notAnswered: 'উত্তর দেওয়া হয়নি',
    mriDeclarationHeading: 'MRI রোগীর ঘোষণা এবং স্বেচ্ছায় সম্মতি',
    mriDeclarationTemplate:
      'আমি {signer} ঘোষণা করছি যে {patient} (UHID: {uhid})-এর জন্য {procedure} MRI স্ক্যান আমাকে আমার বোধগম্য ভাষায় বোঝানো হয়েছে। MRI সম্পূর্ণ ঐচ্ছিক এবং পরীক্ষার আগে সম্মতি প্রত্যাহার করার অধিকার আমার আছে।',
    mriAck2:
      'আমি উপরের MRI রোগীর ঘোষণা পড়েছি, সব সন্দেহ দূর করেছি এবং স্বেচ্ছায় MRI পরীক্ষা করাতে সম্মতি দিচ্ছি।',
  },
  kn: {
    stepReviewLabel: 'ಹಂತ 2: ಸಮ್ಮತಿ ಪತ್ರದ ಪರಿಶೀಲನೆ',
    languageLabel: 'ಭಾಷೆ:',
    videoAckLabel: 'ನಾನು ಆನಿಮೇಟೆಡ್ ವೀಡಿಯೊ ವಿವರಣೆಯನ್ನು ನೋಡಿ ಪ್ರಕ್ರಿಯೆ ಮತ್ತು ಅಪಾಯಗಳನ್ನು ಅರ್ಥಮಾಡಿಕೊಂಡಿದ್ದೇನೆ.',
    fastingQuestion: '3. ಪ್ರಕ್ರಿಯೆಗೂ ಮುನ್ನ ಉಪವಾಸ ಪೂರ್ಣಗೊಂಡಿದೆಯೇ?',
    notAnswered: 'ಉತ್ತರಿಸಿಲ್ಲ',
    mriDeclarationHeading: 'MRI ರೋಗಿಯ ಘೋಷಣೆ ಮತ್ತು ಸ್ವಯಂಪ್ರೇರಿತ ಸಮ್ಮತಿ',
    mriDeclarationTemplate:
      '{patient} (UHID: {uhid}) ಅವರಿಗಾಗಿ {procedure} MRI ಸ್ಕ್ಯಾನ್ ಬಗ್ಗೆ ನನಗೆ ಅರ್ಥವಾಗುವ ಭಾಷೆಯಲ್ಲಿ ವಿವರಿಸಲಾಗಿದೆ ಎಂದು ನಾನು {signer} ಘೋಷಿಸುತ್ತೇನೆ. MRI ಸ್ವಯಂಪ್ರೇರಿತವಾಗಿದೆ ಮತ್ತು ಪರೀಕ್ಷೆಯ ಮೊದಲು ಸಮ್ಮತಿಯನ್ನು ಹಿಂತೆಗೆದುಕೊಳ್ಳುವ ಹಕ್ಕು ನನಗಿದೆ.',
    mriAck2:
      'ಮೇಲಿನ MRI ರೋಗಿಯ ಘೋಷಣೆಯನ್ನು ನಾನು ಓದಿದ್ದೇನೆ, ಸಂದೇಹಗಳನ್ನು ಪರಿಹರಿಸಿಕೊಂಡಿದ್ದೇನೆ ಮತ್ತು ಸ್ವಯಂಪ್ರೇರಣೆಯಿಂದ MRI ಗೆ ಸಮ್ಮತಿಸುತ್ತೇನೆ.',
  },
  ml: {
    stepReviewLabel: 'ഘട്ടം 2: സമ്മതപത്രം അവലോകനം',
    languageLabel: 'ഭാഷ:',
    videoAckLabel: 'ആനിമേറ്റഡ് വീഡിയോ വിശദീകരണം ഞാൻ കാണുകയും നടപടിക്രമവും അപകടസാധ്യതകളും മനസ്സിലാക്കുകയും ചെയ്തു.',
    fastingQuestion: '3. പരിശോധനയ്ക്ക് മുമ്പ് ഉപവാസം (ഒഴിഞ്ഞ വയർ) പൂർത്തിയായോ?',
    notAnswered: 'ഉത്തരം നൽകിയിട്ടില്ല',
    mriDeclarationHeading: 'MRI രോഗി പ്രഖ്യാപനവും സ്വമേധയാ ഉള്ള സമ്മതവും',
    mriDeclarationTemplate:
      '{patient} (UHID: {uhid}) യ്ക്കുള്ള {procedure} MRI സ്കാൻ എനിക്ക് മനസ്സിലാകുന്ന ഭാഷയിൽ വിശദീകരിച്ചു തന്നിട്ടുണ്ടെന്ന് ഞാൻ {signer} പ്രഖ്യാപിക്കുന്നു. MRI സ്വമേധയാ ഉള്ളതാണ്, പരിശോധനയ്ക്ക് മുമ്പ് സമ്മതം പിൻവലിക്കാനുള്ള അവകാശം എനിക്കുണ്ട്.',
    mriAck2:
      'മുകളിലുള്ള MRI രോഗി പ്രഖ്യാപനം ഞാൻ വായിച്ചു മനസ്സിലാക്കുകയും സ്വമേധയാ MRI പരിശോധനയ്ക്ക് സമ്മതം നൽകുകയും ചെയ്യുന്നു.',
  },
  mr: {
    stepReviewLabel: 'टप्पा 2: संमती पत्राचे पुनरावलोकन',
    languageLabel: 'भाषा:',
    videoAckLabel: 'मी अ‍ॅनिमेटेड व्हिडिओ स्पष्टीकरण पाहिले आहे आणि प्रक्रिया व धोके समजून घेतले आहेत.',
    fastingQuestion: '3. तपासणीपूर्वी उपवास (रिकाम्या पोटी राहणे) पूर्ण झाले का?',
    notAnswered: 'उत्तर दिलेले नाही',
    mriDeclarationHeading: 'MRI रुग्ण घोषणा आणि स्वेच्छा संमती',
    mriDeclarationTemplate:
      'मी {signer} घोषित करतो/करते की {patient} (UHID: {uhid}) साठीचे {procedure} MRI स्कॅन मला समजणाऱ्या भाषेत समजावून सांगण्यात आले आहे. MRI ऐच्छिक आहे आणि तपासणीपूर्वी संमती मागे घेण्याचा मला अधिकार आहे.',
    mriAck2:
      'मी वरील MRI रुग्ण घोषणा वाचली आहे, शंकांचे निरसन केले आहे आणि स्वेच्छेने MRI प्रक्रियेस संमती देतो/देते.',
  },
  pa: {
    stepReviewLabel: 'ਪੜਾਅ 2: ਸਹਿਮਤੀ ਪੱਤਰ ਦੀ ਸਮੀਖਿਆ',
    languageLabel: 'ਭਾਸ਼ਾ:',
    videoAckLabel: 'ਮੈਂ ਐਨੀਮੇਟਿਡ ਵੀਡੀਓ ਵਿਆਖਿਆ ਦੇਖ ਲਈ ਹੈ ਅਤੇ ਪ੍ਰਕਿਰਿਆ ਤੇ ਖ਼ਤਰਿਆਂ ਨੂੰ ਸਮਝ ਲਿਆ ਹੈ।',
    fastingQuestion: '3. ਕੀ ਪ੍ਰਕਿਰਿਆ ਤੋਂ ਪਹਿਲਾਂ ਖਾਲੀ ਪੇਟ ਰਹਿਣਾ ਪੂਰਾ ਹੋਇਆ?',
    notAnswered: 'ਜਵਾਬ ਨਹੀਂ ਦਿੱਤਾ ਗਿਆ',
    mriDeclarationHeading: 'MRI ਮਰੀਜ਼ ਘੋਸ਼ਣਾ ਅਤੇ ਆਪਣੀ ਮਰਜ਼ੀ ਨਾਲ ਸਹਿਮਤੀ',
    mriDeclarationTemplate:
      'ਮੈਂ {signer} ਘੋਸ਼ਣਾ ਕਰਦਾ/ਕਰਦੀ ਹਾਂ ਕਿ {patient} (UHID: {uhid}) ਲਈ {procedure} MRI ਸਕੈਨ ਮੈਨੂੰ ਸਮਝ ਆਉਣ ਵਾਲੀ ਭਾਸ਼ਾ ਵਿੱਚ ਸਮਝਾ ਦਿੱਤਾ ਗਿਆ ਹੈ। MRI ਆਪਣੀ ਮਰਜ਼ੀ ਨਾਲ ਹੈ ਅਤੇ ਜਾਂਚ ਤੋਂ ਪਹਿਲਾਂ ਸਹਿਮਤੀ ਵਾਪਸ ਲੈਣ ਦਾ ਮੈਨੂੰ ਅਧਿਕਾਰ ਹੈ।',
    mriAck2:
      'ਮੈਂ ਉੱਪਰ ਦਿੱਤੀ MRI ਮਰੀਜ਼ ਘੋਸ਼ਣਾ ਪੜ੍ਹ ਲਈ ਹੈ, ਸਾਰੇ ਸ਼ੱਕ ਦੂਰ ਕਰ ਲਏ ਹਨ ਅਤੇ ਆਪਣੀ ਮਰਜ਼ੀ ਨਾਲ MRI ਲਈ ਸਹਿਮਤੀ ਦਿੰਦਾ/ਦਿੰਦੀ ਹਾਂ।',
  },
  as: {
    stepReviewLabel: 'স্তৰ 2: সন্মতি পত্ৰ পৰ্যালোচনা',
    languageLabel: 'ভাষা:',
    videoAckLabel: 'মই এনিমেটেড ভিডিঅ’ ব্যাখ্যা চাইছোঁ আৰু পদ্ধতি তথা বিপদসমূহ বুজি পাইছোঁ।',
    fastingQuestion: '3. পৰীক্ষাৰ আগতে লঘোণে থকা সম্পূৰ্ণ হৈছে নেকি?',
    notAnswered: 'উত্তৰ দিয়া হোৱা নাই',
    mriDeclarationHeading: 'MRI ৰোগী ঘোষণা আৰু স্বইচ্ছাকৃত সন্মতি',
    mriDeclarationTemplate:
      'মই {signer} ঘোষণা কৰিছোঁ যে {patient} (UHID: {uhid})-ৰ বাবে {procedure} MRI স্কেন মোক মই বুজা ভাষাত বুজাই দিয়া হৈছে। MRI সম্পূৰ্ণ ঐচ্ছিক আৰু পৰীক্ষাৰ আগতে সন্মতি প্ৰত্যাহাৰ কৰাৰ মোৰ অধিকাৰ আছে।',
    mriAck2:
      'মই ওপৰৰ MRI ৰোগী ঘোষণা পঢ়িছোঁ, সকলো সন্দেহ স্পষ্ট কৰিছোঁ আৰু স্বেচ্ছাই MRI পৰীক্ষাৰ বাবে সন্মতি দিছোঁ।',
  },
  gu: {
    stepReviewLabel: 'પગલું 2: સંમતિ પત્રક સમીક્ષા',
    languageLabel: 'ભાષા:',
    videoAckLabel: 'મેં એનિમેટેડ વિડિયો સમજૂતી જોઈ લીધી છે અને પ્રક્રિયા તથા જોખમો સમજી લીધા છે.',
    fastingQuestion: '3. શું પ્રક્રિયા પહેલા ભૂખ્યા રહેવાનું પૂર્ણ થયું છે?',
    notAnswered: 'જવાબ આપ્યો નથી',
    mriDeclarationHeading: 'MRI દર્દી ઘોષણા અને સ્વૈચ્છિક સંમતિ',
    mriDeclarationTemplate:
      'હું {signer} જાહેર કરું છું કે {patient} (UHID: {uhid}) માટેનું {procedure} MRI સ્કેન મને હું સમજું તે ભાષામાં સમજાવવામાં આવ્યું છે. MRI સ્વૈચ્છિક છે અને તપાસ પહેલા સંમતિ પાછી ખેંચવાનો મને અધિકાર છે.',
    mriAck2:
      'મેં ઉપરની MRI દર્દી ઘોષણા વાંચી છે, બધી શંકાઓ સ્પષ્ટ કરી છે અને હું સ્વેચ્છાએ MRI પ્રક્રિયા માટે સંમતિ આપું છું.',
  },
};
