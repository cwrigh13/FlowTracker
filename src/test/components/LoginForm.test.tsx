import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import { LoginForm } from '../../components/LoginForm';

// Mock the auth context
const mockLogin = vi.fn();
const mockLogout = vi.fn();
const mockNavigate = vi.fn();

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    logout: mockLogout,
    isAuthenticated: false,
    isLoading: false,
    user: null,
  }),
}));

// Mock react-router-dom
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock the API
vi.mock('../../services/api', () => ({
  login: vi.fn(),
}));

// Helper function to render with router
const renderWithRouter = (component: React.ReactElement) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders login form with all required fields', () => {
    renderWithRouter(<LoginForm />);
    
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/library slug/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('has correct default values', () => {
    renderWithRouter(<LoginForm />);
    
    const librarySlugInput = screen.getByLabelText(/library slug/i) as HTMLInputElement;
    expect(librarySlugInput.value).toBe('demo-library');
  });

  it('does not submit when required fields are empty', async () => {
    const user = userEvent.setup();
    renderWithRouter(<LoginForm />);

    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const submitButton = screen.getByRole('button', { name: /sign in/i });
    await user.click(submitButton);

    expect(emailInput.validity.valueMissing).toBe(true);
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('does not submit an invalid email address', async () => {
    const user = userEvent.setup();
    renderWithRouter(<LoginForm />);

    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    await user.type(emailInput, 'invalid-email');
    await user.type(passwordInput, 'password123');
    await user.click(submitButton);

    expect(emailInput.validity.typeMismatch).toBe(true);
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('calls login function with correct data on successful submission', async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValueOnce({});
    
    renderWithRouter(<LoginForm />);
    
    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    const librarySlugInput = screen.getByLabelText(/library slug/i) as HTMLInputElement;
    const submitButton = screen.getByRole('button', { name: /sign in/i });
    
    await user.clear(librarySlugInput);
    
    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password123');
    await user.type(librarySlugInput, 'test-library');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        library_slug: 'test-library',
      });
    });
  });

  it('shows loading state during login', async () => {
    const user = userEvent.setup();
    mockLogin.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
    
    renderWithRouter(<LoginForm />);
    
    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    const librarySlugInput = screen.getByLabelText(/library slug/i) as HTMLInputElement;
    const submitButton = screen.getByRole('button', { name: /sign in/i });
    
    await user.clear(librarySlugInput);
    
    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password123');
    await user.type(librarySlugInput, 'test-library');
    await user.click(submitButton);
    
    expect(screen.getByText(/signing in/i)).toBeInTheDocument();
    expect(submitButton).toBeDisabled();
  });

  it('shows error message on login failure', async () => {
    const user = userEvent.setup();
    const errorMessage = 'Invalid credentials';
    mockLogin.mockRejectedValueOnce(new Error(errorMessage));
    
    renderWithRouter(<LoginForm />);
    
    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    const librarySlugInput = screen.getByLabelText(/library slug/i) as HTMLInputElement;
    const submitButton = screen.getByRole('button', { name: /sign in/i });
    
    await user.clear(librarySlugInput);
    
    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'wrongpassword');
    await user.type(librarySlugInput, 'test-library');
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText(errorMessage)).toBeInTheDocument();
    });
  });

  it('trims whitespace from email and library slug but not the password', async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValueOnce({});

    renderWithRouter(<LoginForm />);

    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    const librarySlugInput = screen.getByLabelText(/library slug/i) as HTMLInputElement;
    const submitButton = screen.getByRole('button', { name: /sign in/i });

    await user.clear(librarySlugInput);
    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, '  password123  ');
    await user.type(librarySlugInput, '  test-library  ');
    await user.click(submitButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: '  password123  ',
        library_slug: 'test-library',
      });
    });
  });

  it('handles form submission with Enter key', async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValueOnce({});
    
    renderWithRouter(<LoginForm />);
    
    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    const librarySlugInput = screen.getByLabelText(/library slug/i) as HTMLInputElement;
    
    await user.clear(librarySlugInput);
    
    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password123');
    await user.type(librarySlugInput, 'test-library');
    await user.keyboard('{Enter}');
    
    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        library_slug: 'test-library',
      });
    });
  });

  it('autofills demo credentials when demo button is clicked', async () => {
    const user = userEvent.setup();
    renderWithRouter(<LoginForm />);
    
    const emailInput = screen.getByLabelText(/email/i) as HTMLInputElement;
    const passwordInput = screen.getByLabelText(/password/i) as HTMLInputElement;
    const librarySlugInput = screen.getByLabelText(/library slug/i) as HTMLInputElement;
    const demoButton = screen.getByRole('button', { name: /fill demo credentials/i });
    
    // Initially, email and password should be empty
    expect(emailInput.value).toBe('');
    expect(passwordInput.value).toBe('');
    expect(librarySlugInput.value).toBe('demo-library'); // Default value
    
    await user.click(demoButton);
    
    // After clicking, all fields should be filled with demo credentials
    expect(emailInput.value).toBe('admin@demo.com');
    expect(passwordInput.value).toBe('password123');
    expect(librarySlugInput.value).toBe('demo-library');
  });

  it('clears error messages when demo credentials are autofilled', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValueOnce(new Error('Invalid credentials'));
    renderWithRouter(<LoginForm />);

    await user.type(screen.getByLabelText(/email/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrongpassword');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /fill demo credentials/i }));

    expect(screen.queryByText('Invalid credentials')).not.toBeInTheDocument();
  });
});
