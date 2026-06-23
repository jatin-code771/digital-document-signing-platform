import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { CheckCircle, Download, FileText, ChevronLeft, ChevronRight, PenTool, X } from 'lucide-react';
import { Document as PdfDocument, Page, pdfjs } from 'react-pdf';
import SignatureCanvas from 'react-signature-canvas';
import { API_BASE_URL } from '../config';

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

const Sign = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [signedDoc, setSignedDoc] = useState(null);
  
  // Signer identity state
  const [signerEmail, setSignerEmail] = useState('');
  
  // PDF states
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  
  // Modal & Signature pad states
  const [showPad, setShowPad] = useState(false);
  const [signatureImage, setSignatureImage] = useState(null);
  
  const sigCanvasRef = useRef({});
  const pdfPageRef = useRef(null);

  useEffect(() => {
    fetchDocument();
  }, [id]);

  const fetchDocument = async () => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/documents/public/${id}`);
      setDocument(data);
      if (data.status === 'completed') {
        setCompleted(true);
        setSignedDoc(data);
      }
    } catch (error) {
      console.error('Error loading public document:', error);
      alert('Document not found or link has expired');
    } finally {
      setLoading(false);
    }
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
  };

  const handleClearSignature = () => {
    sigCanvasRef.current?.clear();
  };

  const handleSaveSignature = () => {
    if (sigCanvasRef.current?.isEmpty()) {
      alert('Please draw your signature first');
      return;
    }
    // Use the raw canvas to bypass the third-party bundling issue with getTrimmedCanvas
    const signatureDataUrl = sigCanvasRef.current?.getCanvas().toDataURL('image/png');
    setSignatureImage(signatureDataUrl);
    setShowPad(false);
  };

  const handleSubmitSignature = async (e) => {
    e.preventDefault();
    if (!signerEmail.trim()) {
      alert('Please enter your email to verify your identity');
      return;
    }
    if (!signatureImage) {
      alert('Please click the signature box and draw your signature');
      return;
    }

    setSigning(true);
    try {
      const payload = {
        email: signerEmail,
        signatureImage
      };
      const { data } = await axios.post(`${API_BASE_URL}/api/documents/public/${id}/sign`, payload);
      setSignedDoc(data);
      setCompleted(true);
    } catch (error) {
      console.error('Error signing document:', error);
      alert(error.response?.data?.message || 'Failed to submit signature. Make sure your email matches the assigned signer.');
    } finally {
      setSigning(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ textAlign: 'center', paddingTop: '100px' }}>
        <p className="text-muted">Loading document for signing...</p>
      </div>
    );
  }

  if (completed && signedDoc) {
    const downloadUrl = `${API_BASE_URL}${signedDoc.signedFileUrl}`;
    return (
      <div className="container" style={{ maxWidth: '600px', paddingTop: '80px', textAlign: 'center' }}>
        <div className="glass-panel" style={{ padding: '40px 30px' }}>
          <CheckCircle size={64} color="var(--secondary-color)" style={{ marginBottom: '24px' }} />
          <h2 className="gradient-text" style={{ marginBottom: '12px' }}>Document Signed Successfully!</h2>
          <p className="text-muted" style={{ marginBottom: '30px' }}>
            Thank you. Your signature has been applied and the final document is ready.
          </p>
          
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '12px', 
            padding: '16px', 
            border: '1px solid var(--border-light)', 
            borderRadius: 'var(--border-radius-sm)',
            backgroundColor: 'var(--surface-light)',
            marginBottom: '30px',
            textAlign: 'left'
          }}>
            <FileText size={32} color="var(--primary-color)" />
            <div>
              <p style={{ margin: 0, fontWeight: 600 }}>{signedDoc.title}</p>
              <p className="text-muted" style={{ margin: 0, fontSize: '0.8rem' }}>Signed Document PDF</p>
            </div>
          </div>

          <a 
            href={downloadUrl} 
            download 
            target="_blank" 
            rel="noreferrer"
            className="btn btn-primary" 
            style={{ width: '100%', textDecoration: 'none', display: 'inline-flex' }}
          >
            <Download size={18} />
            Download Signed PDF
          </a>
        </div>
      </div>
    );
  }

  // Get coordinates of the signature box
  const hasField = document.signatureFields && document.signatureFields.length > 0;
  const field = hasField ? document.signatureFields[0] : null;
  const isFieldOnCurrentPage = field && field.page === pageNumber;

  const pdfUrl = `${API_BASE_URL}${document.fileUrl}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: 'var(--bg-color)' }}>
      {/* Top Header */}
      <div className="prepare-top-bar" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 24px',
        backdropFilter: 'blur(10px)'
      }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{document.title}</h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted-light)' }}>Please review and sign the document</span>
        </div>
      </div>

      {/* Signing Interface */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Form Panel */}
        <div className="prepare-sidebar" style={{
          width: '340px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          boxSizing: 'border-box'
        }}>
          <form onSubmit={handleSubmitSignature} style={{ display: 'flex', flexDirection: 'column', gap: '24px', height: '100%' }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '8px' }}>
                  Verify Your Email
                </label>
                <input 
                  type="email" 
                  required
                  placeholder="your.email@example.com" 
                  value={signerEmail} 
                  onChange={(e) => setSignerEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    boxSizing: 'border-box',
                    border: '1px solid var(--border-light)',
                    borderRadius: 'var(--border-radius-sm)',
                    backgroundColor: 'var(--bg-color)',
                    color: 'var(--text-color)'
                  }}
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted-light)', marginTop: '4px', display: 'block' }}>
                  Must match the email address assigned by the sender.
                </span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '8px' }}>
                  Your Signature
                </label>
                {signatureImage ? (
                  <div style={{ 
                    border: '1px solid var(--border-light)', 
                    borderRadius: 'var(--border-radius-sm)',
                    backgroundColor: '#ffffff',
                    padding: '10px',
                    textAlign: 'center',
                    position: 'relative'
                  }}>
                    <img src={signatureImage} alt="Your signature" style={{ maxHeight: '60px', maxWidth: '100%' }} />
                    <button 
                      type="button" 
                      onClick={() => setSignatureImage(null)}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '8px',
                        background: 'rgba(239, 68, 68, 0.1)',
                        color: '#ef4444',
                        border: 'none',
                        borderRadius: '50%',
                        width: '20px',
                        height: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPad(true)}
                    className="btn btn-secondary"
                    style={{ width: '100%', padding: '16px', display: 'flex', flexDirection: 'column', gap: '8px', borderStyle: 'dashed' }}
                  >
                    <PenTool size={20} color="var(--primary-color)" />
                    <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>Create Signature</span>
                  </button>
                )}
              </div>
            </div>

            <button 
              type="submit" 
              className="btn btn-primary" 
              disabled={signing || !signatureImage || !signerEmail}
              style={{ width: '100%' }}
            >
              {signing ? 'Submitting...' : 'Confirm & Sign Document'}
            </button>
          </form>
        </div>

        {/* PDF Document Viewer */}
        <div style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          backgroundColor: '#0f172a',
          padding: '24px',
          overflowY: 'auto'
        }}>
          {/* Zoom controls / Page selector */}
          <div className="prepare-controls" style={{
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            padding: '8px 16px',
            borderRadius: '24px',
            marginBottom: '24px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
          }}>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '6px', borderRadius: '50%' }}
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber(p => p - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: '0.9rem' }}>
              Page <strong>{pageNumber}</strong> of {numPages || '?'}
            </span>
            <button 
              className="btn btn-secondary" 
              style={{ padding: '6px', borderRadius: '50%' }}
              disabled={pageNumber >= numPages}
              onClick={() => setPageNumber(p => p + 1)}
            >
              <ChevronRight size={16} />
            </button>
            <span style={{ borderLeft: '1px solid var(--border-light)', height: '16px', margin: '0 8px' }}></span>
            <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => setScale(s => Math.max(0.6, s - 0.1))}>-</button>
            <span style={{ fontSize: '0.8rem' }}>{Math.round(scale * 100)}%</span>
            <button className="btn btn-secondary" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => setScale(s => Math.min(2.0, s + 0.1))}>+</button>
          </div>

          {/* Actual PDF page wrapper */}
          <div style={{ position: 'relative', boxShadow: '0 10px 25px rgba(0,0,0,0.3)', borderRadius: '4px' }}>
            <PdfDocument
              file={pdfUrl}
              onLoadSuccess={onDocumentLoadSuccess}
              loading={<div style={{ color: 'white', padding: '40px' }}>Loading PDF document...</div>}
            >
              <div 
                ref={pdfPageRef}
                style={{ position: 'relative' }}
              >
                <Page
                  pageNumber={pageNumber}
                  scale={scale}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                />
                
                {/* Overlay Signature Placeholder */}
                {isFieldOnCurrentPage && (
                  <div
                    onClick={() => setShowPad(true)}
                    style={{
                      position: 'absolute',
                      left: `${field.x}%`,
                      top: `${field.y}%`,
                      width: '150px',
                      height: '60px',
                      border: '2px dashed var(--primary-color)',
                      backgroundColor: signatureImage ? 'rgba(16, 185, 129, 0.12)' : 'rgba(99, 102, 241, 0.12)',
                      borderColor: signatureImage ? 'var(--secondary-color)' : 'var(--primary-color)',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 4px 10px rgba(0,0,0,0.15)',
                      zIndex: 100
                    }}
                  >
                    {signatureImage ? (
                      <img src={signatureImage} alt="Your signature" style={{ maxHeight: '100%', maxWidth: '100%' }} />
                    ) : (
                      <div style={{ textAlign: 'center', pointerEvents: 'none' }}>
                        <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--primary-color)', textTransform: 'uppercase' }}>
                          Click here
                        </div>
                        <div style={{ fontSize: '0.6rem', color: '#1e293b', fontWeight: 500 }}>
                          To Sign Document
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </PdfDocument>
          </div>
        </div>
      </div>

      {/* Signature Pad Modal Popup */}
      {showPad && (
        <div style={{
          position: 'fixed',
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(4px)'
        }}>
          <div className="glass-panel animate-fade-in" style={{
            backgroundColor: 'var(--bg-color)',
            width: '100%',
            maxWidth: '500px',
            padding: '24px',
            border: '1px solid var(--border-light)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0 }}>Draw Your Signature</h3>
              <button 
                onClick={() => setShowPad(false)} 
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted-light)' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ 
              border: '1px solid var(--border-light)', 
              borderRadius: 'var(--border-radius-sm)',
              backgroundColor: '#ffffff',
              marginBottom: '20px',
              overflow: 'hidden'
            }}>
              <SignatureCanvas 
                ref={sigCanvasRef}
                penColor="black"
                canvasProps={{ 
                  width: 452, 
                  height: 180, 
                  className: 'sigCanvas',
                  style: { display: 'block', cursor: 'crosshair' }
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button type="button" className="btn btn-secondary" onClick={handleClearSignature}>
                Clear
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSaveSignature}>
                Apply Signature
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sign;
