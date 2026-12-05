// Le dinar a 3 décimales : on stocke TOUJOURS des millimes (entiers).
export const toMillimes = (dt) =>
  Math.round(parseFloat(String(dt).replace(',', '.')) * 1000);

export const formatDT = (millimes) =>
  (millimes / 1000).toLocaleString('fr-FR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }) + ' DT';
