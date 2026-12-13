import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../ui/Button';

export const DemoLoginButton = ({ variant = 'secondary', size = 'lg', className = '', id = 'demo-login-btn' }) => {
  const navigate = useNavigate();
  const { demoLogin } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    try {
      await demoLogin();
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'The demo could not start. Try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      isLoading={isLoading}
      onClick={handleClick}
      id={id}
    >
      Try the demo
    </Button>
  );
};
