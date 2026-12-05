// Express 4 n'attrape pas les erreurs des handlers async : on les envoie au gestionnaire d'erreurs.
export const a = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
