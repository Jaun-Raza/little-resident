function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function validString(value, maxLength = 1000) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
}

module.exports = { asyncHandler, validString };
