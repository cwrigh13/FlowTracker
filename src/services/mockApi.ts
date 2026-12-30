// Mock API service for testing admin dashboard without backend
import {
  UserDetail, CreateUserRequest, UpdateUserRequest, ApiResponse, Collection, Issue, CreateIssueRequest,
  UpdateIssueRequest, PaginatedResponse, IssueWithHistory, MetricsOverview, ResolutionTimeData,
  TeamPerformanceData, IssueTrendsData, StatusDistribution, PriorityBreakdown, CollectionStats, WorkloadBalance
} from './api';
import { SAMPLE_COLLECTIONS, createSampleIssues, createSampleUsers, isResolvedStatus } from '../data/sampleData';
import * as metrics from './metrics';

// The sample tickets and people live in src/data/sampleData.ts
const mockUsers: UserDetail[] = createSampleUsers();
const mockIssues: IssueWithHistory[] = createSampleIssues();

let nextId = mockUsers.length + 1;
let nextIssueId = mockIssues.length + 1;

const CURRENT_USER_ID = '1'; // The demo sign-in is always the admin

const findPerson = (id?: string): Issue['creator'] => {
  const user = mockUsers.find(u => u.id === id);
  return user && { id: user.id, first_name: user.first_name, last_name: user.last_name, email: user.email };
};

const findCollections = (ids: string[] = []): Collection[] => SAMPLE_COLLECTIONS.filter(c => ids.includes(c.id));

const toDateRange = (params?: { startDate?: string; endDate?: string }): metrics.DateRange => {
  const end = params?.endDate ? new Date(params.endDate) : new Date();
  const start = params?.startDate ? new Date(params.startDate) : new Date(end);
  if (!params?.startDate) start.setDate(end.getDate() - 30);
  return { start, end };
};

// Simulate network delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Mock API service class
class MockApiService {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('auth_token');
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    // Simulate network delay
    await delay(300 + Math.random() * 500);

    // Simulate authentication check
    if (endpoint.includes('/api/') && !this.token) {
      throw new Error('Unauthorized: No authentication token');
    }

    // Route to appropriate mock handler
    
    if (endpoint === '/api/users' && options.method === 'GET') {
      return this.getUsers() as T;
    } else if (endpoint === '/api/users' && options.method === 'POST') {
      const body = JSON.parse(options.body as string);
      return this.createUser(body) as T;
    } else if (endpoint.startsWith('/api/users/') && options.method === 'PUT') {
      const id = endpoint.split('/')[3];
      const body = JSON.parse(options.body as string);
      return this.updateUser(id, body) as T;
    } else if (endpoint.startsWith('/api/users/') && options.method === 'DELETE') {
      const id = endpoint.split('/')[3];
      return this.deleteUser(id) as T;
    } else if (endpoint.startsWith('/api/issues/history/by-item/') && options.method === 'GET') {
      const barcode = decodeURIComponent(endpoint.split('/').pop() || '');
      return this.getIssueHistoryByBarcode(barcode) as T;
    } else if (endpoint.startsWith('/api/issues') && options.method === 'GET') {
      const params = new URLSearchParams(endpoint.split('?')[1] || '');
      return this.getIssues({
        page: parseInt(params.get('page') || '1'),
        limit: parseInt(params.get('limit') || '100'),
        type: params.get('type') as 'problem' | 'suggestion' | undefined,
        status: params.get('status') || undefined,
        priority: params.get('priority') as 'low' | 'medium' | 'high' | 'urgent' | undefined,
        assigned_to: params.get('assigned_to') || undefined,
        collection_id: params.get('collection_id') || undefined,
        search: params.get('search') || undefined
      }) as T;
    } else if (endpoint.startsWith('/api/issues') && options.method === 'POST') {
      const body = JSON.parse(options.body as string);
      return this.createIssue(body) as T;
    } else if (endpoint.startsWith('/api/issues/') && options.method === 'PUT') {
      const id = endpoint.split('/')[3];
      const body = JSON.parse(options.body as string);
      return this.updateIssue(id, body) as T;
    } else if (endpoint.startsWith('/api/issues/') && options.method === 'DELETE') {
      const id = endpoint.split('/')[3];
      return this.deleteIssue(id) as T;
    } else if (endpoint === '/api/collections' && options.method === 'GET') {
      return this.getCollections() as T;
    } else if (endpoint === '/health') {
      return {
        success: true,
        message: 'Mock API server is running',
        timestamp: new Date().toISOString()
      } as T;
    }

    throw new Error(`Mock API: Endpoint ${endpoint} not implemented`);
  }

  // User management methods
  async getUsers(): Promise<ApiResponse<UserDetail[]>> {
    console.log('Mock API: Getting users');
    return {
      success: true,
      data: [...mockUsers]
    };
  }

  async createUser(userData: CreateUserRequest): Promise<ApiResponse<UserDetail>> {
    console.log('Mock API: Creating user', userData);
    
    // Check if user already exists
    const existingUser = mockUsers.find(u => u.email === userData.email);
    if (existingUser) {
      throw new Error('User already exists with this email');
    }

    const newUser: UserDetail = {
      id: nextId.toString(),
      email: userData.email,
      first_name: userData.first_name,
      last_name: userData.last_name,
      role: userData.role,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    mockUsers.push(newUser);
    nextId++;

    return {
      success: true,
      data: newUser,
      message: 'User created successfully'
    };
  }

  async updateUser(id: string, userData: UpdateUserRequest): Promise<ApiResponse<UserDetail>> {
    console.log('Mock API: Updating user', id, userData);
    
    const userIndex = mockUsers.findIndex(u => u.id === id);
    if (userIndex === -1) {
      throw new Error('User not found');
    }

    const updatedUser = {
      ...mockUsers[userIndex],
      ...userData,
      updated_at: new Date().toISOString()
    };

    mockUsers[userIndex] = updatedUser;

    return {
      success: true,
      data: updatedUser,
      message: 'User updated successfully'
    };
  }

  async deleteUser(id: string): Promise<ApiResponse> {
    console.log('Mock API: Deleting user', id);
    
    const userIndex = mockUsers.findIndex(u => u.id === id);
    if (userIndex === -1) {
      throw new Error('User not found');
    }

    mockUsers.splice(userIndex, 1);

    return {
      success: true,
      message: 'User deleted successfully'
    };
  }

  // Issue methods
  async getIssues(params?: {
    page?: number;
    limit?: number;
    type?: 'problem' | 'suggestion';
    status?: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    assigned_to?: string;
    collection_id?: string;
    search?: string;
  }): Promise<PaginatedResponse<Issue>> {
    console.log('Mock API: Getting issues', params);
    
    let filteredIssues = [...mockIssues];
    
    // Apply filters
    if (params?.type) {
      filteredIssues = filteredIssues.filter(issue => issue.type === params.type);
    }
    if (params?.status) {
      filteredIssues = filteredIssues.filter(issue => issue.status === params.status);
    }
    if (params?.priority) {
      filteredIssues = filteredIssues.filter(issue => issue.priority === params.priority);
    }
    if (params?.assigned_to) {
      filteredIssues = filteredIssues.filter(issue => issue.assigned_to === params.assigned_to);
    }
    if (params?.search) {
      const searchTerm = params.search.toLowerCase();
      filteredIssues = filteredIssues.filter(issue => 
        issue.title.toLowerCase().includes(searchTerm) ||
        issue.description?.toLowerCase().includes(searchTerm) ||
        issue.item_id?.toLowerCase().includes(searchTerm)
      );
    }
    
    // Pagination
    const page = params?.page || 1;
    const limit = params?.limit || 100;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedIssues = filteredIssues.slice(startIndex, endIndex);
    
    return {
      success: true,
      data: paginatedIssues,
      pagination: {
        page,
        limit,
        total: filteredIssues.length,
        total_pages: Math.ceil(filteredIssues.length / limit)
      }
    };
  }

  async createIssue(issueData: CreateIssueRequest): Promise<ApiResponse<Issue>> {
    console.log('Mock API: Creating issue', issueData);
    
    const id = nextIssueId.toString();
    const now = new Date().toISOString();
    const status = issueData.type === 'problem' ? 'Newly Reported' : 'Received';

    const newIssue: IssueWithHistory = {
      id,
      title: issueData.title,
      description: issueData.description || '',
      item_id: issueData.item_id || '',
      status,
      priority: issueData.priority || 'medium',
      type: issueData.type,
      location: issueData.location,
      created_by: CURRENT_USER_ID,
      assigned_to: issueData.assigned_to,
      due_date: issueData.due_date,
      created_at: now,
      updated_at: now,
      creator: findPerson(CURRENT_USER_ID),
      assignee: findPerson(issueData.assigned_to),
      collections: findCollections(issueData.collection_ids),
      status_history: [{
        id: `${id}-history-1`,
        issue_id: id,
        new_status: status,
        changed_by: CURRENT_USER_ID,
        reason: 'Ticket created',
        created_at: now,
        changer: findPerson(CURRENT_USER_ID)
      }]
    };

    mockIssues.unshift(newIssue);
    nextIssueId++;

    return {
      success: true,
      data: newIssue,
      message: 'Issue created successfully'
    };
  }

  async updateIssue(id: string, issueData: UpdateIssueRequest): Promise<ApiResponse<Issue>> {
    console.log('Mock API: Updating issue', id, issueData);
    
    const issueIndex = mockIssues.findIndex(issue => issue.id === id);
    if (issueIndex === -1) {
      throw new Error('Issue not found');
    }

    const { collection_ids, ...changes } = issueData;
    const current = mockIssues[issueIndex];
    const now = new Date().toISOString();
    const updatedIssue: IssueWithHistory = { ...current, ...changes, updated_at: now };

    if ('collection_ids' in issueData) {
      updatedIssue.collections = findCollections(collection_ids);
    }
    if ('assigned_to' in issueData) {
      updatedIssue.assignee = findPerson(issueData.assigned_to);
    }
    if (issueData.status && issueData.status !== current.status) {
      const history = current.status_history ?? [];
      updatedIssue.resolved_at = isResolvedStatus(issueData.status) ? now : undefined;
      updatedIssue.status_history = [...history, {
        id: `${id}-history-${history.length + 1}`,
        issue_id: id,
        old_status: current.status,
        new_status: issueData.status,
        changed_by: CURRENT_USER_ID,
        created_at: now,
        changer: findPerson(CURRENT_USER_ID)
      }];
    }

    mockIssues[issueIndex] = updatedIssue;

    return {
      success: true,
      data: updatedIssue,
      message: 'Issue updated successfully'
    };
  }

  async deleteIssue(id: string): Promise<ApiResponse> {
    console.log('Mock API: Deleting issue', id);
    
    const issueIndex = mockIssues.findIndex(issue => issue.id === id);
    if (issueIndex === -1) {
      throw new Error('Issue not found');
    }

    mockIssues.splice(issueIndex, 1);

    return {
      success: true,
      message: 'Issue deleted successfully'
    };
  }

  async getIssueHistoryByBarcode(barcode: string): Promise<ApiResponse<IssueWithHistory[]>> {
    console.log('Mock API: Getting issue history for barcode', barcode);
    
    // Every ticket for this item, newest first
    const issuesWithHistory = mockIssues
      .filter(issue => issue.item_id === barcode)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    return {
      success: true,
      data: issuesWithHistory,
      message: `Found ${issuesWithHistory.length} issue(s) for item ${barcode}`
    };
  }

  // Collection methods
  async getCollections(): Promise<ApiResponse<Collection[]>> {
    console.log('Mock API: Getting collections');

    return {
      success: true,
      data: SAMPLE_COLLECTIONS
    };
  }

  // Trial signup - Mock implementation
  async trialSignup(data: any): Promise<ApiResponse<{ token: string; user: any }>> {
    console.log('Mock API: Trial signup', data);
    await delay(800); // Simulate signup processing time
    
    // Mock successful trial signup
    const mockUser = {
      id: String(nextId++),
      email: data.email,
      first_name: data.first_name,
      last_name: data.last_name,
      role: 'admin' as const,
      library: {
        id: String(nextId++),
        name: data.library_name,
        slug: data.library_slug
      }
    };
    
    // Generate mock token
    const mockToken = `mock-trial-token-${Date.now()}`;
    this.setToken(mockToken);
    
    return {
      success: true,
      data: {
        token: mockToken,
        user: mockUser
      },
      message: 'Trial account created successfully. Welcome to FlowTracker!'
    };
  }

  // Metrics methods (Admin only). All worked out from the tickets, see metrics.ts
  async getMetricsOverview(params?: { startDate?: string; endDate?: string }): Promise<ApiResponse<MetricsOverview>> {
    await delay(500);
    return { success: true, data: metrics.getOverview(mockIssues, mockUsers, toDateRange(params)) };
  }

  async getResolutionTimeMetrics(params?: { startDate?: string; endDate?: string; groupBy?: string }): Promise<ApiResponse<ResolutionTimeData[]>> {
    await delay(500);
    return { success: true, data: metrics.getResolutionTimes(mockIssues, toDateRange(params)) };
  }

  async getTeamPerformanceMetrics(_params?: { startDate?: string; endDate?: string }): Promise<ApiResponse<TeamPerformanceData[]>> {
    await delay(500);
    return { success: true, data: metrics.getTeamPerformance(mockIssues, mockUsers) };
  }

  async getIssueTrendsMetrics(params?: { startDate?: string; endDate?: string; groupBy?: string }): Promise<ApiResponse<IssueTrendsData[]>> {
    await delay(500);
    return { success: true, data: metrics.getTrends(mockIssues, toDateRange(params)) };
  }

  async getStatusDistribution(): Promise<ApiResponse<StatusDistribution[]>> {
    await delay(500);
    return { success: true, data: metrics.getStatusCounts(mockIssues) };
  }

  async getPriorityBreakdown(): Promise<ApiResponse<PriorityBreakdown[]>> {
    await delay(500);
    return { success: true, data: metrics.getPriorities(mockIssues) };
  }

  async getCollectionStats(_params?: { startDate?: string; endDate?: string }): Promise<ApiResponse<CollectionStats[]>> {
    await delay(500);
    return { success: true, data: metrics.getCollectionTotals(mockIssues, SAMPLE_COLLECTIONS) };
  }

  async getWorkloadBalance(): Promise<ApiResponse<WorkloadBalance[]>> {
    await delay(500);
    return { success: true, data: metrics.getWorkload(mockIssues, mockUsers) };
  }

  // Health check
  async healthCheck(): Promise<ApiResponse> {
    return this.request<ApiResponse>('/health');
  }

  // Utility methods
  isAuthenticated(): boolean {
    return !!this.token;
  }

  getToken(): string | null {
    return this.token;
  }

  setToken(token: string): void {
    this.token = token;
    localStorage.setItem('auth_token', token);
  }

  logout(): void {
    this.token = null;
    localStorage.removeItem('auth_token');
  }
}

// Create and export singleton instance
export const mockApiService = new MockApiService();

// Export default for convenience
export default mockApiService;
