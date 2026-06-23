import Document from '../models/Document.js';
import { PDFDocument } from 'pdf-lib';
import fs from 'fs';
import path from 'path';
import { sendEmail } from '../utils/sendEmail.js';


// @desc    Upload a new document
// @route   POST /api/documents
// @access  Private
export const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const title = req.body.title || req.file.originalname;

    const document = new Document({
      title,
      fileUrl: `/${req.file.path.replace(/\\/g, '/')}`, // Normalize path for windows
      sender: req.user._id,
      status: 'draft'
    });

    const createdDocument = await document.save();

    res.status(201).json(createdDocument);
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ message: 'Server error during upload' });
  }
};

// @desc    Get all documents for a user (sender)
// @route   GET /api/documents
// @access  Private
export const getMyDocuments = async (req, res) => {
  try {
    const documents = await Document.find({ sender: req.user._id }).sort({ createdAt: -1 });
    res.json(documents);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching documents' });
  }
};

// @desc    Get single document by ID
// @route   GET /api/documents/:id
// @access  Private
export const getDocumentById = async (req, res) => {
  try {
    const document = await Document.findById(req.id || req.params.id);
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }
    // Check if the user is the sender
    if (document.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this document' });
    }
    res.json(document);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching document' });
  }
};

// @desc    Prepare document (set signers and signature fields)
// @route   PUT /api/documents/:id/prepare
// @access  Private
export const prepareDocument = async (req, res) => {
  try {
    const { signers, signatureFields } = req.body;
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    if (document.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to modify this document' });
    }

    document.signers = signers.map(email => ({ email, hasSigned: false }));
    document.signatureFields = signatureFields;
    document.status = 'pending';

    const updatedDocument = await document.save();
    
    // Print the unique signing link to the console for easy local testing!
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const signingLink = `${frontendUrl}/sign/${updatedDocument._id}`;
    
    console.log(`\n\n==================================================`);
    console.log(`🎉 SIGNING LINK GENERATED FOR LOCAL TESTING:`);
    console.log(signingLink);
    console.log(`==================================================\n\n`);

    // Send a real email if configured in .env, otherwise mock it in console
    const signerEmail = signers[0]; // For MVP we support single signer
    sendEmail({
      to: signerEmail,
      subject: `Signature Request: ${updatedDocument.title}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #4F46E5; margin-top: 0;">Signature Requested</h2>
          <p>Hello,</p>
          <p>You have been requested to sign the document: <strong>${updatedDocument.title}</strong>.</p>
          <div style="margin: 30px 0;">
            <a href="${signingLink}" target="_blank" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; display: inline-block;">
              Review and Sign Document
            </a>
          </div>
          <p style="font-size: 0.85rem; color: #64748b;">
            If you cannot click the button above, copy and paste this link into your web browser:<br />
            <a href="${signingLink}">${signingLink}</a>
          </p>
        </div>
      `
    }).catch(err => console.error("Background email sending error:", err));

    res.json(updatedDocument);
  } catch (error) {
    console.error('Prepare document error:', error);
    res.status(500).json({ message: 'Server error preparing document' });
  }
};

// @desc    Get public document info for signer (unauthenticated)
// @route   GET /api/documents/public/:id
// @access  Public
export const getPublicDocumentById = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }
    
    // Return only necessary public details
    res.json({
      _id: document._id,
      title: document.title,
      fileUrl: document.fileUrl,
      signatureFields: document.signatureFields,
      status: document.status
    });
  } catch (error) {
    console.error('Get public document error:', error);
    res.status(500).json({ message: 'Server error fetching document' });
  }
};

// @desc    Sign document (stamp signature onto PDF via pdf-lib)
// @route   POST /api/documents/public/:id/sign
// @access  Public
export const signDocument = async (req, res) => {
  try {
    const { signatureImage, email } = req.body;
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    if (document.status === 'completed') {
      return res.status(400).json({ message: 'Document is already fully signed' });
    }

    if (!signatureImage) {
      return res.status(400).json({ message: 'Signature image is required' });
    }

    // Resolve file paths
    const originalPdfPath = path.join(process.cwd(), document.fileUrl.replace(/^\//, ''));
    
    // Load original PDF
    const pdfBytes = await fs.promises.readFile(originalPdfPath);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const pages = pdfDoc.getPages();

    // Embed base64 PNG signature image
    const base64Data = signatureImage.replace(/^data:image\/\w+;base64,/, "");
    const signatureImageBytes = Buffer.from(base64Data, 'base64');
    const signatureImg = await pdfDoc.embedPng(signatureImageBytes);

    // Overlay signature on all signature fields for this signer
    // For MVP, overlay the signature at the first signature field
    if (document.signatureFields && document.signatureFields.length > 0) {
      const field = document.signatureFields[0];
      const pageIndex = Math.max(0, field.page - 1);
      const page = pages[pageIndex];
      const { width, height } = page.getSize();

      // Signature dimensions
      const sigWidth = 150;
      const sigHeight = 60;

      // Map percentage to PDF points (y starting from bottom in pdf-lib)
      const xPos = (field.x / 100) * width;
      const yPos = height - ((field.y / 100) * height) - sigHeight;

      page.drawImage(signatureImg, {
        x: xPos,
        y: yPos,
        width: sigWidth,
        height: sigHeight,
      });
    }

    // Save the PDF
    const signedPdfBytes = await pdfDoc.save();
    
    // Create new signed file
    const signedFileName = `signed-${Date.now()}-${path.basename(document.fileUrl)}`;
    const signedRelativePath = `uploads/${signedFileName}`;
    const signedAbsolutePath = path.join(process.cwd(), signedRelativePath);

    await fs.promises.writeFile(signedAbsolutePath, signedPdfBytes);

    // Update document in database
    document.signers = document.signers.map(s => {
      if (s.email.toLowerCase() === email.toLowerCase()) {
        return {
          ...s,
          hasSigned: true,
          signedAt: new Date(),
          signatureImage
        };
      }
      return s;
    });

    document.status = 'completed';
    document.signedFileUrl = `/${signedRelativePath}`;

    const updatedDocument = await document.save();
    res.json(updatedDocument);
  } catch (error) {
    console.error('Sign document error:', error);
    res.status(500).json({ message: 'Server error signing document' });
  }
};

