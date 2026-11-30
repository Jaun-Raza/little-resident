const mongoose = require("mongoose");

const contactSchema = new mongoose.Schema(
  {
    person: { type: mongoose.Schema.Types.ObjectId, ref: "Person", required: true },
    name: { type: String, required: true, maxlength: 60 },
    nameKey: { type: String, required: true, maxlength: 60 },
    email: { type: String, required: true, maxlength: 200 }
  },
  { timestamps: true }
);

contactSchema.index({ person: 1, nameKey: 1 }, { unique: true });

module.exports = mongoose.model("Contact", contactSchema);