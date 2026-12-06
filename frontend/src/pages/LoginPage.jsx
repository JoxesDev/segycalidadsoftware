import React, { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Link,
  TextField,
  Typography,
} from '@mui/material';
import LocalHospitalRoundedIcon from '@mui/icons-material/LocalHospitalRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import { useAuth } from '../context/AuthContext';
import AccessibilityControls from '../components/AccessibilityControls';
import { extractApiError } from '../utils/formatters';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'No se pudo iniciar sesión. Verifique sus credenciales.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoUser = (u) => {
    setUsername(u);
    setError('');
  };

  return (
    <Box className="min-h-screen flex flex-col items-center justify-center px-4 py-8 bg-gradient-to-br from-brand-50 via-white to-slate-100">
      <Box className="mb-4 flex items-center gap-2 flex-wrap justify-center">
        <Typography variant="body2" color="text.secondary">
          Accesibilidad:
        </Typography>
        <AccessibilityControls />
      </Box>

      <Card sx={{ maxWidth: 480, width: '100%' }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Box className="flex flex-col items-center text-center mb-6">
            <Box
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-3"
              sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}
            >
              <LocalHospitalRoundedIcon sx={{ fontSize: 36 }} />
            </Box>
            <Typography component="h1" variant="h4">
              Cuidarte+
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
              Portal Seguro de Exámenes Médicos · CreaLab SpA
            </Typography>
          </Box>

          {error && (
            <Alert severity="error" role="alert" sx={{ mb: 3 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} noValidate className="space-y-4">
            <TextField
              id="login-username"
              label="Nombre de usuario"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
              autoFocus
              placeholder="Ej: rosa.soto"
              inputProps={{ 'aria-required': 'true' }}
            />

            <TextField
              id="login-password"
              label="Contraseña"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              inputProps={{ 'aria-required': 'true' }}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        onClick={() => setShowPassword((prev) => !prev)}
                        edge="end"
                      >
                        {showPassword ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={submitting || !username.trim() || !password}
              startIcon={<LockRoundedIcon />}
            >
              {submitting ? 'Ingresando de forma segura...' : 'Iniciar Sesión'}
            </Button>
          </Box>

          <Box className="mt-5 text-center">
            <Typography variant="body2">
              ¿Es paciente nuevo?{' '}
              <Link component={RouterLink} to="/registro" fontWeight={700}>
                Crear cuenta rápidamente
              </Link>
            </Typography>
          </Box>

          <Divider sx={{ my: 3 }} />

          <Box className="rounded-xl bg-slate-50 p-3 border border-slate-200">
            <Typography variant="caption" fontWeight={700} display="block" gutterBottom>
              Usuarios de prueba disponibles (clic para completar usuario):
            </Typography>
            <Box className="flex flex-wrap gap-1.5 mt-1">
              <Chip label="Administrador (admin)" clickable size="small" onClick={() => fillDemoUser('admin')} />
              <Chip label="Médico (dr.araya)" clickable size="small" onClick={() => fillDemoUser('dr.araya')} />
              <Chip label="Paciente (rosa.soto)" clickable size="small" onClick={() => fillDemoUser('rosa.soto')} />
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
