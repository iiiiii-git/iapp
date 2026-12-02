import React from 'react';
import { CloudVaultPage } from './components/CloudVaultPage';
import './styles/cloud.css';

interface CloudModuleProps {
  isActive?: boolean;
  onOpenAppSettings?: () => void;
}

export const CloudModule: React.FC<CloudModuleProps> = ({
  isActive = true,
  onOpenAppSettings,
}) => {
  return <CloudVaultPage isActive={isActive} onOpenAppSettings={onOpenAppSettings} />;
};

export default CloudModule;
