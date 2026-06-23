import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Upload, FileText, Clock, CheckCircle } from 'lucide-react';
import { API_BASE_URL } from '../config';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState(null);

  useEffect(() => {
    fetchDocuments();
  }, []);

  const fetchDocuments = async () => {
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/documents`);
      setDocuments(data);
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', file.name);

    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/documents`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      setFile(null);
      navigate(`/prepare/${data._id}`);
    } catch (error) {
      console.error('Error uploading document:', error);
      alert('Failed to upload document');
    } finally {
      setUploading(false);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed': return <CheckCircle size={18} color="var(--secondary-color)" />;
      case 'pending': return <Clock size={18} color="#f59e0b" />;
      default: return <FileText size={18} color="var(--text-muted-light)" />;
    }
  };

  return (
    <div className="container" style={{ paddingTop: '40px', paddingBottom: '60px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
        <h1 className="gradient-text">Dashboard</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span>Welcome, <strong>{user?.name}</strong></span>
          <button className="btn btn-secondary" onClick={handleLogout}>Logout</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
        
        {/* Upload Section */}
        <div className="glass-panel" style={{ padding: '30px' }}>
          <h3 style={{ marginBottom: '20px' }}>Upload Document</h3>
          <form onSubmit={handleUpload}>
            <div style={{ 
              border: '2px dashed var(--border-light)', 
              borderRadius: 'var(--border-radius)', 
              padding: '40px 20px', 
              textAlign: 'center',
              marginBottom: '20px',
              cursor: 'pointer',
              transition: 'var(--transition)'
            }}
            onClick={() => document.getElementById('fileUpload').click()}
            >
              <Upload size={32} color="var(--primary-color)" style={{ marginBottom: '12px' }} />
              <p style={{ margin: 0, fontWeight: 500 }}>
                {file ? file.name : 'Click to select a PDF'}
              </p>
              <p className="text-muted" style={{ fontSize: '0.8rem', margin: '4px 0 0 0' }}>Max file size: 10MB</p>
              <input 
                type="file" 
                id="fileUpload" 
                accept="application/pdf" 
                style={{ display: 'none' }} 
                onChange={handleFileChange}
              />
            </div>
            
            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ width: '100%' }}
              disabled={!file || uploading}
            >
              {uploading ? 'Uploading...' : 'Upload & Prepare'}
            </button>
          </form>
        </div>

        {/* Documents List */}
        <div className="glass-panel" style={{ padding: '30px' }}>
          <h3 style={{ marginBottom: '20px' }}>Your Documents</h3>
          
          {loading ? (
            <p className="text-muted">Loading documents...</p>
          ) : documents.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <FileText size={48} color="var(--border-light)" style={{ marginBottom: '16px' }} />
              <p className="text-muted">You have not uploaded any documents yet.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {documents.map((doc) => (
                <div key={doc._id} style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  padding: '16px',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--border-radius-sm)',
                  backgroundColor: 'var(--surface-light)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {getStatusIcon(doc.status)}
                    <div>
                      <p style={{ margin: 0, fontWeight: 500 }}>{doc.title}</p>
                      <p className="text-muted" style={{ margin: 0, fontSize: '0.8rem' }}>
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <span style={{ 
                      padding: '4px 8px', 
                      borderRadius: '4px', 
                      fontSize: '0.75rem', 
                      fontWeight: 500,
                      backgroundColor: doc.status === 'completed' ? 'rgba(16, 185, 129, 0.1)' : 
                                      doc.status === 'pending' ? 'rgba(245, 158, 11, 0.1)' : 
                                      'rgba(100, 116, 139, 0.1)',
                      color: doc.status === 'completed' ? 'var(--secondary-color)' : 
                             doc.status === 'pending' ? '#f59e0b' : 
                             'var(--text-muted-light)'
                    }}>
                      {doc.status.toUpperCase()}
                    </span>
                    <button 
                      className="btn btn-secondary" 
                      style={{ padding: '4px 12px', fontSize: '0.8rem' }}
                      onClick={() => navigate(`/prepare/${doc._id}`)}
                    >
                      Prepare
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        
      </div>
    </div>
  );
};

export default Dashboard;
