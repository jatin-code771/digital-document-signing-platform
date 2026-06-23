import mongoose from 'mongoose';

const signatureFieldSchema = new mongoose.Schema({
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  page: { type: Number, required: true },
  signerEmail: { type: String, required: true },
});

const documentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
  },
  fileUrl: {
    type: String, // Path or URL to the original uploaded PDF
    required: true,
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  signers: [{
    email: { type: String, required: true },
    hasSigned: { type: Boolean, default: false },
    signedAt: { type: Date },
    signatureImage: { type: String } // base64 or URL of the signature image
  }],
  signatureFields: [signatureFieldSchema],
  status: {
    type: String,
    enum: ['draft', 'pending', 'completed'],
    default: 'draft'
  },
  signedFileUrl: {
    type: String // Path or URL to the final signed PDF
  }
}, { timestamps: true });

const Document = mongoose.model('Document', documentSchema);
export default Document;
