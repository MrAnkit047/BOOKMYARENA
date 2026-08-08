import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const MessageContext = createContext(null);

export function MessageProvider({ children }) {
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');

  const showMessage = (content, type = 'success') => {
    setMessage(content);
    setMessageType(type);
  };

  const clearMessage = () => {
    setMessage('');
    setMessageType('success');
  };

  useEffect(() => {
    if (!message) return undefined;
    const timeout = window.setTimeout(clearMessage, 4000);
    return () => window.clearTimeout(timeout);
  }, [message]);

  const value = useMemo(
    () => ({ message, messageType, showMessage, clearMessage }),
    [message, messageType]
  );

  return <MessageContext.Provider value={value}>{children}</MessageContext.Provider>;
}

export function useMessage() {
  const context = useContext(MessageContext);
  if (!context) {
    throw new Error('useMessage must be used within MessageProvider');
  }
  return context;
}
