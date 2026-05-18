const API_URL = 'https://arshith-rbe9.onrender.com/api';

// Function to communicate with backend
export const fetchAPI = async (
  endpoint,
  method = 'GET',
  body = null
) => {

  // Get token from localStorage
  const token = localStorage.getItem('token');

  // Request headers
  const headers = {
    'Content-Type': 'application/json'
  };

  // Add token if available
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Fetch configuration
  const config = {
    method,
    headers
  };

  // Add body if present
  if (body) {
    config.body = JSON.stringify(body);
  }

  try {

    // Send request to backend
    const response = await fetch(
      `${API_URL}${endpoint}`,
      config
    );

    // Convert response to JSON
    const data = await response.json();

    // Handle errors
    if (!response.ok) {
      throw new Error(
        data.message || 'Something went wrong'
      );
    }

    return data;

  } catch (error) {
    throw error;
  }
};

// Logout function
export const logout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');

  window.location.href = '/';
};