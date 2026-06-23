import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, ChevronLeft, ChevronRight, Mail, PenTool, Send } from 'lucide-react';
import { Document as PdfDocument, Page, pdfjs } from 'react-pdf';
import { API_BASE_URL } from '../config';

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

const Prepare = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [document, setDocument] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signerEmail, setSignerEmail] = useState('');
  
  // PDF render states
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  
  // Signature placeholder states
  const [signaturePlaced, setSignaturePlaced] = useState(false);
  const [signaturePos, setSignaturePos] = useState({ x: 50, y: 50 }); // in percentages
  const [isDragging, setIsDragging] = useState(false);
  
  const pdfPageRef = useRef(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const posStartRef = useRef({ x: 50, y: 50 });

  useEffect(() => {
    fetchDocument();
  }, [id]);

  const fetchDocument = async () => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/documents/${id}`);
      setDocument(data);
      if (data.signers && data.signers.length > 0) {
        setSignerEmail(data.signers[0].email);
      }
      if (data.signatureFields && data.signatureFields.length > 0) {
        const field = data.signatureFields[0];
        setSignaturePos({ x: field.x, y: field.y });
        setPageNumber(field.page);
        setSignaturePlaced(true);
      }
    } catch (error) {
      console.error('Error fetching document:', error);
      alert('Failed to load document');
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
  };

  const handlePlaceSignature = () => {
    if (!signaturePlaced) {
      setSignaturePlaced(true);
      setSignaturePos({ x: 40, y: 40 }); // Place near middle-left
    }
  };

  // Pointer/Mouse events for smooth dragging
  const handlePointerDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    posStartRef.current = { ...signaturePos };
  };

  const handlePointerMove = (e) => {
    if (!isDragging || !pdfPageRef.current) return;
    
    const rect = pdfPageRef.current.getBoundingClientRect();
    const deltaX = e.clientX - dragStartRef.current.x;
    const deltaY = e.clientY - dragStartRef.current.y;
    
    // Convert deltas to percentages relative to container size
    const deltaPctX = (deltaX / rect.width) * 100;
    const deltaPctY = (deltaY / rect.height) * 100;
    
    let newX = posStartRef.current.x + deltaPctX;
    let newY = posStartRef.current.y + deltaPctY;
    
    // Bounds check (keep it between 0% and 90% so the box stays inside)
    newX = Math.max(0, Math.min(85, newX));
    newY = Math.max(0, Math.min(95, newY));
    
    setSignaturePos({ x: newX, y: newY });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    }
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging, signaturePos]);

  const handleSend = async () => {
    if (!signerEmail.trim()) {
      alert('Please enter a signer email address');
      return;
    }
    if (!signaturePlaced) {
      alert('Please place a signature box on the document');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        signers: [signerEmail],
        signatureFields: [
          {
            x: Math.round(signaturePos.x),
            y: Math.round(signaturePos.y),
            page: pageNumber,
            signerEmail
          }
        ]
      };
      await axios.put(`${API_BASE_URL}/api/documents/${id}/prepare`, payload);
      alert('Document prepared and sent to signer!');
      navigate('/dashboard');
    } catch (error) {
      console.error('Error preparing document:', error);
      alert('Failed to send document');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ textAlign: 'center', paddingTop: '100px' }}>
        <p className="text-muted">Loading document editor...</p>
      </div>
    );
  }

  const pdfUrl = `${API_BASE_URL}${document.fileUrl}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: 'var(--bg-color)' }}>
      {/* Top Navigation Bar */}
      <div 
        className="prepare-top-bar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 24px',
          backdropFilter: 'blur(10px)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button className="btn btn-secondary" style={{ padding: '8px' }} onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={18} />
          </button>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>{document.title}</h3>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted-light)' }}>Prepare fields for signing</span>
          </div>
        </div>

        <button 
          className="btn btn-primary" 
          onClick={handleSend}
          disabled={saving}
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <Send size={16} />
          {saving ? 'Sending...' : 'Send to Signer'}
        </button>
      </div>

      {/* Main Workspace Layout */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Control Sidebar */}
        <div className="prepare-sidebar" style={{
          width: '320px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          boxSizing: 'border-box'
        }}>
          {/* Signer Email input */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '8px' }}>
              Signer's Email
            </label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-muted-light)' }} />
              <input 
                type="email" 
                placeholder="signer@example.com" 
                value={signerEmail} 
                onChange={(e) => setSignerEmail(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 10px 10px 36px',
                  boxSizing: 'border-box',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--border-radius-sm)',
                  backgroundColor: 'var(--bg-color)',
                  color: 'var(--text-color)'
                }}
              />
            </div>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--border-light)', margin: 0 }} />

          {/* Place fields panel */}
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '12px' }}>
              Fields
            </label>
            <button
              onClick={handlePlaceSignature}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px',
                border: '1px dashed var(--primary-color)',
                borderRadius: 'var(--border-radius-sm)',
                backgroundColor: 'rgba(99, 102, 241, 0.05)',
                cursor: 'pointer',
                textAlign: 'left',
                transition: 'var(--transition)'
              }}
              className="field-button"
            >
              <div style={{
                backgroundColor: 'var(--primary-color)',
                color: 'white',
                padding: '6px',
                borderRadius: '4px'
              }}>
                <PenTool size={16} />
              </div>
              <div>
                <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>Signature Block</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted-light)' }}>Click to place on PDF</div>
              </div>
            </button>
          </div>
        </div>

        {/* PDF Viewer Container */}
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
          <div 
            className="prepare-controls"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              padding: '8px 16px',
              borderRadius: '24px',
              marginBottom: '24px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
            }}
          >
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
                
                {/* Drag-and-drop Signature Box */}
                {signaturePlaced && (
                  <div
                    onPointerDown={handlePointerDown}
                    style={{
                      position: 'absolute',
                      left: `${signaturePos.x}%`,
                      top: `${signaturePos.y}%`,
                      width: '150px',
                      height: '60px',
                      border: '2px solid var(--primary-color)',
                      backgroundColor: 'rgba(79, 70, 229, 0.12)',
                      borderRadius: '4px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: isDragging ? 'grabbing' : 'grab',
                      userSelect: 'none',
                      touchAction: 'none',
                      boxShadow: '0 4px 10px rgba(0,0,0,0.2)',
                      transition: isDragging ? 'none' : 'transform 0.1s ease',
                      zIndex: 100
                    }}
                  >
                    <div style={{ textAlign: 'center', pointerEvents: 'none' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'var(--primary-color)', textTransform: 'uppercase' }}>
                        Signature
                      </div>
                      <div style={{ fontSize: '0.6rem', color: '#1e293b', fontWeight: 500 }}>
                        {signerEmail || 'signer@example.com'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </PdfDocument>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Prepare;
