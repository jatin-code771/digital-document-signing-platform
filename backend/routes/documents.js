import express from 'express';
import { uploadDocument, getMyDocuments, getDocumentById, prepareDocument, getPublicDocumentById, signDocument } from '../controllers/documentController.js';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getMyDocuments)
  .post(protect, upload.single('file'), uploadDocument);

// Public signer routes (unauthenticated but secured by obscure MongoDB IDs)
router.route('/public/:id')
  .get(getPublicDocumentById);

router.route('/public/:id/sign')
  .post(signDocument);

router.route('/:id')
  .get(protect, getDocumentById);

router.route('/:id/prepare')
  .put(protect, prepareDocument);

export default router;
