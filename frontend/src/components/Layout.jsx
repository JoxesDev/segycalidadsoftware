import React, { useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import PeopleRoundedIcon from '@mui/icons-material/PeopleRounded';
import MedicalInformationRoundedIcon from '@mui/icons-material/MedicalInformationRounded';
import FolderSharedRoundedIcon from '@mui/icons-material/FolderSharedRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import SecurityRoundedIcon from '@mui/icons-material/SecurityRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import LocalHospitalRoundedIcon from '@mui/icons-material/LocalHospitalRounded';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import AccessibilityControls from './AccessibilityControls';
import { ROLE_LABELS } from '../utils/formatters';

const DRAWER_WIDTH = 272;

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { highContrast } = useAccessibility();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {
      label: 'Inicio',
      to: '/',
      icon: <DashboardRoundedIcon />,
      roles: ['administrador', 'medico', 'paciente'],
    },
    {
      label: 'Pacientes',
      to: '/pacientes',
      icon: <PeopleRoundedIcon />,
      roles: ['administrador', 'medico'],
    },
    {
      label: user?.rol === 'paciente' ? 'Mis Exámenes' : 'Exámenes Médicos',
      to: '/examenes',
      icon: <MedicalInformationRoundedIcon />,
      roles: ['administrador', 'medico', 'paciente'],
    },
    {
      label: user?.rol === 'paciente' ? 'Mis Documentos' : 'Documentos Clínicos',
      to: '/documentos',
      icon: <FolderSharedRoundedIcon />,
      roles: ['administrador', 'medico', 'paciente'],
    },
    {
      label: 'Gestión de Usuarios',
      to: '/usuarios',
      icon: <ManageAccountsRoundedIcon />,
      roles: ['administrador'],
    },
    {
      label: 'Auditoría y Seguridad',
      to: '/auditoria',
      icon: <SecurityRoundedIcon />,
      roles: ['administrador'],
    },
  ].filter((item) => !user || item.roles.includes(user.rol));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const drawerContent = (
    <Box className="flex flex-col h-full">
      <Box className="px-5 py-5 flex items-center gap-3">
        <Box
          className="w-11 h-11 rounded-xl flex items-center justify-center"
          sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}
        >
          <LocalHospitalRoundedIcon />
        </Box>
        <Box>
          <Typography variant="h6" sx={{ lineHeight: 1.15 }}>
            Cuidarte+
          </Typography>
          <Typography variant="caption" color="text.secondary">
            CreaLab SpA · Salud Digital
          </Typography>
        </Box>
      </Box>

      <Divider />

      <Box className="px-4 py-3">
        <Typography variant="body2" fontWeight={700} noWrap>
          {user?.nombre_completo}
        </Typography>
        <Box className="mt-1 flex items-center gap-2 flex-wrap">
          <Chip
            label={ROLE_LABELS[user?.rol] || user?.rol}
            size="small"
            color="primary"
            variant="outlined"
          />
        </Box>
      </Box>

      <Divider />

      <Box component="nav" aria-label="Menú principal" className="flex-1 px-2 py-2">
        <List>
          {navItems.map((item) => {
            const selected =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);
            return (
              <ListItem key={item.to} disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  component={RouterLink}
                  to={item.to}
                  selected={selected}
                  onClick={() => setMobileOpen(false)}
                  sx={{
                    borderRadius: 2,
                    minHeight: 48,
                    '&.Mui-selected': {
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                      '& .MuiListItemIcon-root': { color: 'primary.contrastText' },
                      '&:hover': { bgcolor: 'primary.dark' },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{ fontWeight: selected ? 700 : 500 }}
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
      </Box>

      <Divider />
      <Box className="p-3">
        <Button
          fullWidth
          variant="outlined"
          color="error"
          startIcon={<LogoutRoundedIcon />}
          onClick={handleLogout}
        >
          Cerrar Sesión
        </Button>
      </Box>
    </Box>
  );

  return (
    <Box className="min-h-screen flex">
      <a href="#contenido-principal" className="skip-link">
        Saltar al contenido principal
      </a>

      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          bgcolor: 'background.paper',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: highContrast ? '#000000' : '#d9e6ea',
        }}
      >
        <Toolbar className="flex justify-between gap-2 flex-wrap py-1">
          <Box className="flex items-center gap-2">
            <IconButton
              color="inherit"
              aria-label="Abrir menú de navegación"
              edge="start"
              onClick={() => setMobileOpen(!mobileOpen)}
              sx={{ display: { md: 'none' } }}
            >
              <MenuRoundedIcon />
            </IconButton>
            <Typography variant="subtitle1" fontWeight={700} noWrap>
              Plataforma de Gestión Clínica Segura
            </Typography>
          </Box>

          <AccessibilityControls />
        </Toolbar>
      </AppBar>

      {/* Navegación Lateral */}
      <Box component="aside" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
          }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              borderRight: highContrast ? '2px solid #000000' : '1px solid #d9e6ea',
            },
          }}
        >
          {drawerContent}
        </Drawer>
      </Box>

      {/* Área Principal */}
      <Box
        id="contenido-principal"
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, sm: 3, md: 4 },
          mt: 8,
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
