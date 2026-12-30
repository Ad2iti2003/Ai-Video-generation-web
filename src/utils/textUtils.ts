/**
 * Strips Markdown formatting (# headings, **bold**, *italic*, bullets) so TTS voices
 * never read "hash hash hash" aloud and captions stay clean.
 */
export function sanitizeSpeechText(raw: string): string {
  return (raw || '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function estimateSpeechStats(text: string): {
  words: number;
  estimatedSec: number;
} {
  const cleaned = sanitizeSpeechText(text);
  if (!cleaned) return { words: 0, estimatedSec: 0 };
  const words = cleaned.split(/\s+/).filter(Boolean).length;
  // Conversational Hindi/English storytelling pace (~2.3 words/sec)
  const estimatedSec = Math.max(2, Math.round(words / 2.3));
  return { words, estimatedSec };
}

export interface ReelScriptTemplate {
  id: string;
  label: string;
  lang: 'hi' | 'en';
  text: string;
}

export const REEL_SCRIPT_TEMPLATES: ReelScriptTemplate[] = [
  {
    id: 'water-hi',
    label: '💧 Water Tip (Hindi)',
    lang: 'hi',
    text:
      'अरे बेटा! क्या तुम दिन भर में पर्याप्त पानी पीते हो? सुनो दादी की एक छोटी सी बात। सुबह उठते ही सबसे पहले एक गिलास गुनगुना पानी पियो। इससे शरीर की सारी थकान दूर होती है, पेट साफ रहता है और चेहरे पर भी चमक आती है। दिन भर में कम से कम सात से आठ गिलास पानी ज़रूर पियो, और याद रखना — एक साथ नहीं, आराम से घूँट-घूँट करके। अपनी सेहत का ध्यान रखना बेटा, और हाँ, यह बात अपने घर वालों को भी ज़रूर बताना!',
  },
  {
    id: 'water-en',
    label: '💧 Water Tip (English)',
    lang: 'en',
    text:
      'Come here, dear! Are you drinking enough water every day? Listen to one simple tip from your grandmother. Start every morning with one warm glass of water before tea or coffee. It wakes up your body, keeps your stomach happy, and gives your skin a natural glow. Try to drink seven to eight glasses slowly throughout the day, one small sip at a time. Take good care of yourself, and share this little tip with someone you love!',
  },
  {
    id: 'hair-hi',
    label: '🌿 Hair Care (Hindi)',
    lang: 'hi',
    text:
      'अरे बेटा! ज़रा इधर तो आओ। आज दादी तुम्हें बताती हैं कि बालों को लंबा, घना और मज़बूत कैसे रखना है। सबसे पहले अपने खाने में प्रोटीन, हरी सब्ज़ियाँ, आँवला और बादाम ज़रूर शामिल करो। हफ्ते में दो बार हल्के गुनगुने नारियल तेल से धीरे-धीरे सिर की मालिश करो। इससे जड़ें मज़बूत होती हैं और बाल झड़ना कम होता है। थोड़ा धैर्य रखो और मुस्कुराते रहो!',
  },
];
