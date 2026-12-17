// The offline payment methods, shared by the booking, the payment confirmation and the e-mails.
// Online card payment is added last (Systempay), so for now every booking is an offline one.
export const OFFLINE_METHODS = ['transfer', 'cheque', 'ancv', 'eusko', 'cash'];

export const METHOD_LABELS = {
  transfer: 'Virement',
  cheque: 'Chèque',
  ancv: 'Chèques-vacances ANCV',
  eusko: 'Eusko',
  cash: 'Espèces'
};

// How a method reads inside a sentence: "nous avons bien reçu votre règlement de 90 € par virement".
export const METHOD_IN_SENTENCE = {
  transfer: 'par virement',
  cheque: 'par chèque',
  ancv: 'par chèques-vacances ANCV',
  eusko: 'en Eusko',
  cash: 'en espèces'
};

// Which Settings field holds the instructions of each method.
export const INSTRUCTION_KEYS = {
  transfer: 'transferInstructions',
  cheque: 'chequeInstructions',
  ancv: 'ancvInstructions',
  eusko: 'euskoInstructions',
  cash: 'cashInstructions'
};

// Caroline fills in her payment details (IBAN, cheque address...) in the Settings collection. While a
// text is still empty, the visitor reads this sentence instead of an empty box.
export const FALLBACK_INSTRUCTIONS = 'Lilika vous communique très prochainement les informations de règlement.';

export const instructionsFor = (settings, method) => settings[INSTRUCTION_KEYS[method]] || FALLBACK_INSTRUCTIONS;
