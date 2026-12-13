"""Approved, deterministic worker guidance. No diagnostic or generative claims."""

GUIDANCE = {
    "en": {
        "routine": "Keep water accessible, use planned breaks and follow your site safety procedure.",
        "elevated": "Take planned breaks, use shade or cooling and tell your supervisor if the work feels unusually difficult.",
        "high": "Tell your supervisor before continuing high-exposure work. Confirm water, recovery space and the rest plan.",
        "critical": "Stop and contact the designated safety lead now. Follow the site emergency procedure if anyone feels unwell.",
    },
    "te": {
        "routine": "నీరు అందుబాటులో ఉంచండి, నిర్ణయించిన విరామాలు తీసుకోండి మరియు పని ప్రదేశ భద్రతా విధానాన్ని పాటించండి.",
        "elevated": "నిర్ణయించిన విరామాలు తీసుకోండి, నీడ లేదా చల్లని ప్రదేశం ఉపయోగించండి మరియు పని అసాధారణంగా కష్టంగా అనిపిస్తే సూపర్వైజర్‌కు చెప్పండి.",
        "high": "ఎండలో పని కొనసాగించే ముందు సూపర్వైజర్‌కు చెప్పండి. నీరు, విశ్రాంతి స్థలం మరియు విరామ ప్రణాళికను నిర్ధారించండి.",
        "critical": "వెంటనే పని ఆపి నియమిత భద్రతా బాధ్యుణ్ణి సంప్రదించండి. ఎవరైనా అస్వస్థతగా ఉంటే అత్యవసర విధానాన్ని పాటించండి.",
    },
    "hi": {
        "routine": "पानी उपलब्ध रखें, निर्धारित विराम लें और कार्यस्थल की सुरक्षा प्रक्रिया का पालन करें।",
        "elevated": "निर्धारित विराम लें, छाया या ठंडी जगह का उपयोग करें और काम असामान्य रूप से कठिन लगे तो सुपरवाइज़र को बताएं।",
        "high": "अधिक धूप वाले काम को जारी रखने से पहले सुपरवाइज़र को बताएं। पानी, आराम की जगह और विराम योजना की पुष्टि करें।",
        "critical": "काम रोकें और तुरंत निर्धारित सुरक्षा अधिकारी से संपर्क करें। कोई अस्वस्थ हो तो आपातकालीन प्रक्रिया अपनाएं।",
    },
}


def get_guidance(language: str, band: str) -> dict:
    return {
        "language": language,
        "band": band,
        "message": GUIDANCE[language][band],
        "disclaimer": "General safety guidance only; not medical advice, diagnosis, or a safe-work clearance.",
    }
