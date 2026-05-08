const HttpError = require("./httpError");

function ensureRequiredFields(body, fields) {
  const missing = fields.filter((field) => {
    const value = body[field];
    return value === undefined || value === null || value === "";
  });

  if (missing.length) {
    throw new HttpError(400, "Missing required fields.", { missing });
  }
}

module.exports = {
  ensureRequiredFields,
};
