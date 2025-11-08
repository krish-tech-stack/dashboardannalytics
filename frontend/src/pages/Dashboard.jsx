import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Search, TrendingUp, TrendingDown, FileText, Upload, DollarSign, Home, MessageSquare, File, Settings, Users, Layers } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const COLORS = ['#3b82f6', '#f97316', '#fbbf24', '#10b981', '#8b5cf6'];

function Dashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [stats, setStats] = useState(null);
  const [invoiceTrends, setInvoiceTrends] = useState([]);
  const [topVendors, setTopVendors] = useState([]);
  const [categorySpend, setCategorySpend] = useState([]);
  const [cashOutflow, setCashOutflow] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [chatQuestion, setChatQuestion] = useState('');
  const [chatResponse, setChatResponse] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      fetchDashboardData();
    }
  }, [activeTab]);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, trendsRes, vendorsRes, categoryRes, outflowRes, invoicesRes] = await Promise.all([
        axios.get(`${API}/stats`),
        axios.get(`${API}/invoice-trends`),
        axios.get(`${API}/vendors/top10`),
        axios.get(`${API}/category-spend`),
        axios.get(`${API}/cash-outflow`),
        axios.get(`${API}/invoices?limit=50`)
      ]);

      setStats(statsRes.data);
      setInvoiceTrends(trendsRes.data);
      setTopVendors(vendorsRes.data);
      setCategorySpend(categoryRes.data);
      setCashOutflow(outflowRes.data);
      setInvoices(invoicesRes.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  };

  const handleChatSubmit = async () => {
    if (!chatQuestion.trim()) return;
    
    setLoading(true);
    try {
      const response = await axios.post(`${API}/chat-with-data`, {
        question: chatQuestion
      });
      setChatResponse(response.data);
    } catch (error) {
      console.error('Error sending chat query:', error);
      setChatResponse({
        question: chatQuestion,
        generated_query: 'Error generating query',
        results: [],
        explanation: error.response?.data?.detail || 'An error occurred'
      });
    } finally {
      setLoading(false);
    }
  };

  const filteredInvoices = invoices.filter(inv => 
    inv.invoice_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.vendor.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="dashboard-container" data-testid="dashboard-container">
      {/* Sidebar */}
      <div className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">B</div>
          <div className="sidebar-logo-text">
            <div className="sidebar-logo-title">Buchhaltung</div>
            <div className="sidebar-logo-subtitle">12 members</div>
          </div>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-title">GENERAL</div>
          <ul className="sidebar-menu">
            <li 
              className={`sidebar-menu-item ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
              data-testid="tab-dashboard"
            >
              <Home size={18} />
              Dashboard
            </li>
            <li className="sidebar-menu-item">
              <FileText size={18} />
              Invoice
            </li>
            <li className="sidebar-menu-item">
              <File size={18} />
              Other files
            </li>
            <li className="sidebar-menu-item">
              <Layers size={18} />
              Departments
            </li>
            <li className="sidebar-menu-item">
              <Users size={18} />
              Users
            </li>
            <li className="sidebar-menu-item">
              <Settings size={18} />
              Settings
            </li>
          </ul>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-title">AI FEATURES</div>
          <ul className="sidebar-menu">
            <li 
              className={`sidebar-menu-item ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveTab('chat')}
              data-testid="tab-chat-with-data"
            >
              <MessageSquare size={18} />
              Chat With Data
            </li>
          </ul>
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {/* Header */}
        <div className="dashboard-header">
          <div className="dashboard-header-title" data-testid="page-title">
            {activeTab === 'dashboard' ? 'Dashboard' : 'Chat With Data'}
          </div>
          <div className="dashboard-header-user">
            <div className="user-info">
              <div className="user-name">Amit Jadhav</div>
              <div className="user-role">Admin</div>
            </div>
            <div className="user-avatar">AJ</div>
          </div>
        </div>

        {/* Dashboard Content */}
        {activeTab === 'dashboard' && (
          <div className="dashboard-content">
            {/* Stats Cards */}
            <div className="stats-grid">
              <div className="stat-card" data-testid="stat-total-spend">
                <div className="stat-card-header">
                  <div className="stat-card-title">Total Spend</div>
                  <div className="stat-card-badge">(YTD)</div>
                </div>
                <div className="stat-card-value">
                  € {stats?.total_spend?.toLocaleString() || '0'}
                </div>
                <div className="stat-card-footer">
                  <TrendingUp className="stat-card-icon" size={16} style={{color: '#10b981'}} />
                  <span className="stat-card-change positive">{stats?.total_spend_change || '+0%'}</span>
                  <span className="stat-card-label">from last month</span>
                </div>
              </div>

              <div className="stat-card" data-testid="stat-total-invoices">
                <div className="stat-card-header">
                  <div className="stat-card-title">Total Invoices Processed</div>
                </div>
                <div className="stat-card-value">{stats?.total_invoices || 0}</div>
                <div className="stat-card-footer">
                  <TrendingUp className="stat-card-icon" size={16} style={{color: '#10b981'}} />
                  <span className="stat-card-change positive">{stats?.total_invoices_change || '+0%'}</span>
                  <span className="stat-card-label">from last month</span>
                </div>
              </div>

              <div className="stat-card" data-testid="stat-documents-uploaded">
                <div className="stat-card-header">
                  <div className="stat-card-title">Documents Uploaded</div>
                  <div className="stat-card-badge">This Month</div>
                </div>
                <div className="stat-card-value">{stats?.documents_uploaded || 0}</div>
                <div className="stat-card-footer">
                  <TrendingUp className="stat-card-icon" size={16} style={{color: '#10b981'}} />
                  <span className="stat-card-change positive">{stats?.documents_uploaded_change || '0'}</span>
                  <span className="stat-card-label">from last month</span>
                </div>
              </div>

              <div className="stat-card" data-testid="stat-average-invoice">
                <div className="stat-card-header">
                  <div className="stat-card-title">Average Invoice Value</div>
                </div>
                <div className="stat-card-value">
                  € {stats?.average_invoice_value?.toLocaleString() || '0'}
                </div>
                <div className="stat-card-footer">
                  <TrendingUp className="stat-card-icon" size={16} style={{color: '#10b981'}} />
                  <span className="stat-card-change positive">{stats?.average_invoice_change || '+0%'}</span>
                  <span className="stat-card-label">from last month</span>
                </div>
              </div>
            </div>

            {/* Charts Row */}
            <div className="charts-grid">
              {/* Invoice Trends */}
              <div className="chart-card" data-testid="chart-invoice-trends">
                <div className="chart-card-header">
                  <div className="chart-card-title">Invoice Volume + Value Trend</div>
                  <div className="chart-card-subtitle">Invoice count and total spend over 12 months.</div>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={invoiceTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="month" stroke="#9ca3af" style={{fontSize: '12px'}} />
                    <YAxis stroke="#9ca3af" style={{fontSize: '12px'}} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="invoice_count" stroke="#6366f1" strokeWidth={2} name="Invoice Count" />
                    <Line type="monotone" dataKey="total_spend" stroke="#a5b4fc" strokeWidth={2} name="Total Spend" />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Top Vendors */}
              <div className="chart-card" data-testid="chart-top-vendors">
                <div className="chart-card-header">
                  <div className="chart-card-title">Spend by Vendor (Top 10)</div>
                  <div className="chart-card-subtitle">Vendor spend with cumulative percentage distribution.</div>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={topVendors} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis type="number" stroke="#9ca3af" style={{fontSize: '11px'}} />
                    <YAxis dataKey="vendor_name" type="category" width={100} stroke="#9ca3af" style={{fontSize: '11px'}} />
                    <Tooltip />
                    <Bar dataKey="total_spend" fill="#6366f1" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Bottom Grid */}
            <div className="bottom-grid">
              {/* Category Spend */}
              <div className="chart-card" data-testid="chart-category-spend">
                <div className="chart-card-header">
                  <div className="chart-card-title">Spend by Category</div>
                  <div className="chart-card-subtitle">Distribution of spending across different categories.</div>
                </div>
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={categorySpend}
                      dataKey="total_spend"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      innerRadius={40}
                      label
                    >
                      {categorySpend.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Cash Outflow */}
              <div className="chart-card" data-testid="chart-cash-outflow">
                <div className="chart-card-header">
                  <div className="chart-card-title">Cash Outflow Forecast</div>
                  <div className="chart-card-subtitle">Expected payment obligations grouped by due date ranges.</div>
                </div>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={cashOutflow}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="range" stroke="#9ca3af" style={{fontSize: '11px'}} />
                    <YAxis stroke="#9ca3af" style={{fontSize: '11px'}} />
                    <Tooltip />
                    <Bar dataKey="amount" fill="#312e81" />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Top Vendors Table */}
              <div className="chart-card" data-testid="invoices-by-vendor">
                <div className="chart-card-header">
                  <div className="chart-card-title">Invoices by Vendor</div>
                  <div className="chart-card-subtitle">Top vendors by invoice count and net value.</div>
                </div>
                <div style={{overflowY: 'auto', maxHeight: '250px'}}>
                  <table style={{width: '100%', fontSize: '13px'}}>
                    <thead>
                      <tr>
                        <th style={{textAlign: 'left', padding: '8px', color: '#6b7280', fontWeight: 600}}>Vendor</th>
                        <th style={{textAlign: 'right', padding: '8px', color: '#6b7280', fontWeight: 600}}>Net Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topVendors.slice(0, 8).map((vendor, idx) => (
                        <tr key={idx}>
                          <td style={{padding: '8px'}}>{vendor.vendor_name}</td>
                          <td style={{textAlign: 'right', padding: '8px'}}>€ {vendor.total_spend.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Invoices Table */}
            <div className="invoices-table-card" data-testid="invoices-table">
              <div className="table-header">
                <div className="chart-card-title">Recent Invoices</div>
                <div className="table-search">
                  <Search className="table-search-icon" size={16} />
                  <input
                    type="text"
                    placeholder="Search invoices..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    data-testid="invoice-search-input"
                  />
                </div>
              </div>
              <table className="invoices-table">
                <thead>
                  <tr>
                    <th>VENDOR</th>
                    <th>DATE</th>
                    <th>INVOICE NUMBER</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.slice(0, 20).map((invoice, idx) => (
                    <tr key={idx} data-testid={`invoice-row-${idx}`}>
                      <td>{invoice.vendor}</td>
                      <td>{invoice.date}</td>
                      <td>{invoice.invoice_id}</td>
                      <td>€ {invoice.amount.toLocaleString()}</td>
                      <td>
                        <span className={`invoice-status ${invoice.status.toLowerCase()}`}>
                          {invoice.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Chat With Data Content */}
        {activeTab === 'chat' && (
          <div className="dashboard-content">
            <div className="chat-container">
              <div className="chat-interface" data-testid="chat-interface">
                <div className="chat-input-section">
                  <input
                    type="text"
                    className="chat-input"
                    placeholder="Ask a question about your invoice data..."
                    value={chatQuestion}
                    onChange={(e) => setChatQuestion(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleChatSubmit()}
                    data-testid="chat-input"
                  />
                  <button 
                    className="chat-button" 
                    onClick={handleChatSubmit}
                    disabled={loading}
                    data-testid="chat-submit-button"
                  >
                    {loading ? 'Processing...' : 'Ask'}
                  </button>
                </div>

                {chatResponse && (
                  <div className="chat-response" data-testid="chat-response">
                    <div className="chat-response-title">Question:</div>
                    <div style={{marginBottom: '16px', color: '#4f46e5', fontWeight: 500}}>
                      {chatResponse.question}
                    </div>

                    <div className="chat-response-title">Generated MongoDB Query:</div>
                    <div className="query-display" data-testid="generated-query">
                      {chatResponse.generated_query}
                    </div>

                    <div className="chat-response-title">Results:</div>
                    <div style={{fontSize: '13px', color: '#6b7280', marginBottom: '12px'}}>
                      {chatResponse.explanation}
                    </div>

                    {chatResponse.results && chatResponse.results.length > 0 ? (
                      <div style={{overflowX: 'auto'}}>
                        <table className="results-table" data-testid="results-table">
                          <thead>
                            <tr>
                              {Object.keys(chatResponse.results[0]).map((key) => (
                                <th key={key}>{key}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {chatResponse.results.map((row, idx) => (
                              <tr key={idx}>
                                {Object.values(row).map((value, i) => (
                                  <td key={i}>
                                    {typeof value === 'object' 
                                      ? JSON.stringify(value) 
                                      : String(value)
                                    }
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="no-results">No results found</div>
                    )}
                  </div>
                )}

                {!chatResponse && !loading && (
                  <div style={{textAlign: 'center', padding: '40px', color: '#9ca3af'}}>
                    <MessageSquare size={48} style={{margin: '0 auto 16px', opacity: 0.5}} />
                    <p>Ask questions about your invoice data using natural language</p>
                    <p style={{fontSize: '13px', marginTop: '8px'}}>Example: "What's the total spend in the last 90 days?"</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;