import React, { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  Link,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography,
} from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import PersonAddRoundedIcon from '@mui/icons-material/PersonAddRounded';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../utils/formatters';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    nombre_usuario: '',
    nombre_completo: '',
    rut: '',
    correo: '',
    contrasena: '',
    confirmar: '',
    consentimiento_datos: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const checks = [
    { label: 'Mínimo 12 caracteres', ok: form.contrasena.length >= 12 },
    { label: 'Al menos una letra mayúscula (A-Z)', ok: /[A-Z]/.test(form.contrasena) },
    { label: 'Al menos una letra minúscula (a-z)', ok: /[a-z]/.test(form.contrasena) },
    { label: 'Al menos un número (0-9)', ok: /[0-9]/.test(form.contrasena) },
    { label: 'Al menos un símbolo (!@#$%...)', ok: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(form.contrasena) },
  ];
  const policyValid = checks.every((c) => c.ok);

  const handleChange = (field) => (e) => {
    const val = field === 'consentimiento_datos' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.contrasena !== form.confirmar) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (!policyValid) {
      setError('Su contraseña aún no cumple todos los requisitos de seguridad.');
      return;
    }
    if (!form.consentimiento_datos) {
      setError('Debe aceptar el consentimiento de protección de datos personales.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        nombre_usuario: form.nombre_usuario.trim(),
        nombre_completo: form.nombre_completo.trim(),
        rut: form.rut.trim() || undefined,
        correo: form.correo.trim(),
        contrasena: form.contrasena,
        consentimiento_datos: form.consentimiento_datos,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'No se pudo completar el registro.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box className="min-h-screen flex items-center justify-center px-4 py-8 bg-gradient-to-br from-brand-50 via-white to-slate-100">
      <Card sx={{ maxWidth: 560, width: '100%' }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <Typography component="h1" variant="h4" gutterBottom>
            Registro de Nuevo Paciente
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Complete estos datos básicos para acceder de inmediato a sus exámenes médicos
            con el rol de <strong>Paciente</strong>.
          </Typography>

          {error && (
            <Alert severity="error" role="alert" sx={{ mb: 3 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit} className="space-y-4">
            <TextField
              label="Nombre de usuario"
              value={form.nombre_usuario}
              onChange={handleChange('nombre_usuario')}
              required
              helperText="Ejemplo: juan.perez (sin espacios)"
            />

            <TextField
              label="Nombre completo"
              value={form.nombre_completo}
              onChange={handleChange('nombre_completo')}
              required
              placeholder="Ej: Juan Carlos Pérez González"
            />

            <TextField
              label="RUT (opcional, recomendado para vincular exámenes)"
              value={form.rut}
              onChange={handleChange('rut')}
              placeholder="Ej: 12.345.678-5"
            />

            <TextField
              label="Correo electrónico"
              type="email"
              value={form.correo}
              onChange={handleChange('correo')}
              required
              placeholder="correo@ejemplo.cl"
            />

            <TextField
              label="Contraseña segura"
              type="password"
              value={form.contrasena}
              onChange={handleChange('contrasena')}
              required
            />

            <Box className="rounded-xl bg-slate-50 p-3 border border-slate-200">
              <Typography variant="body2" fontWeight={700}>
                Requisitos de contraseña segura:
              </Typography>
              <List dense disablePadding>
                {checks.map((c) => (
                  <ListItem key={c.label} disableGutters sx={{ py: 0.2 }}>
                    <ListItemIcon sx={{ minWidth: 30 }}>
                      {c.ok ? (
                        <CheckCircleRoundedIcon color="success" fontSize="small" />
                      ) : (
                        <RadioButtonUncheckedRoundedIcon color="disabled" fontSize="small" />
                      )}
                    </ListItemIcon>
                    <ListItemText primary={c.label} primaryTypographyProps={{ variant: 'body2' }} />
                  </ListItem>
                ))}
              </List>
            </Box>

            <TextField
              label="Confirmar contraseña"
              type="password"
              value={form.confirmar}
              onChange={handleChange('confirmar')}
              required
            />

            <FormControlLabel
              control={
                <Checkbox
                  checked={form.consentimiento_datos}
                  onChange={handleChange('consentimiento_datos')}
                  required
                />
              }
              label={
                <Typography variant="body2">
                  Autorizo el tratamiento confidencial de mis datos clínicos conforme a la Ley
                  19.628 / 21.719 de Protección de Datos Personales y la Ley 20.584 de Derechos
                  de los Pacientes.
                </Typography>
              }
            />

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={submitting}
              startIcon={<PersonAddRoundedIcon />}
            >
              {submitting ? 'Registrando cuenta...' : 'Confirmar Registro e Ingresar'}
            </Button>
          </Box>

          <Box className="mt-4 text-center">
            <Typography variant="body2">
              ¿Ya tiene una cuenta?{' '}
              <Link component={RouterLink} to="/login" fontWeight={700}>
                Volver a Iniciar Sesión
              </Link>
            </Typography>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
