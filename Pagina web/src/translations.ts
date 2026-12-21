// Textos del sitio en espanol e ingles.
// En su propio modulo para que charts.tsx pueda usarlos sin depender de
// App.tsx, lo que crearia una importacion circular.
import { BarChart3, Bot, Database, FileJson, LineChart, Zap } from 'lucide-react';

export const translations = {
  es: {
    nav: {
      about: 'Conoce sobre mí',
      solutions: 'Soluciones',
      contact: 'Contacto',
      portfolio: 'Portafolio',
      portfolioFull: 'Portafolio de proyectos',
      resume: 'Currículum',
    },
    hero: {
      title: 'Diego Hernández',
      subtitle: 'Desarrollo · Analítica Industrial & IA',
      description: 'Desarrollador de software y analista de datos. Ayudo a empresas industriales y entidades públicas a convertir sus datos en decisiones: construyo la aplicación que les falta, automatizo lo repetitivo y dejo al equipo sabiendo usarlo.',
      cta: 'Agendar diagnóstico gratuito',
      freeConsult: 'La primera consulta de diagnóstico es gratuita',
    },
    analytics: {
      title: 'Showcase de Analítica Avanzada',
      subtitle: 'Así encuentro dónde está el problema antes de proponer una solución',
      pareto: {
        title: 'Diagrama de Pareto (80/20)',
        desc: 'Ordena las causas de paro de mayor a menor y suma su peso. Así se ve en cuáles conviene trabajar primero.',
      },
      ishikawa: {
        title: 'Diagrama de Ishikawa (Espina de Pescado)',
        desc: 'Toma la causa que más pesa en el Pareto y busca su origen en las 6M: mano de obra, maquinaria, métodos, materiales, medición y medio ambiente.',
      },
      radar: {
        title: 'Indicadores contra su meta',
        desc: 'Cada indicador frente a su meta, ordenados por lo que les falta. Entrega y eficiencia son los que más se alejan.',
      },
      trends: {
        title: 'Análisis Predictivo de Tendencias',
        desc: 'Una recta ajustada al histórico proyecta las próximas cuatro semanas. La franja es el rango probable y se abre a medida que el pronóstico se aleja de hoy.',
      },
      dashboard: {
        title: 'Dashboard de Control en Tiempo Real',
        desc: 'Visualización de KPIs críticos para el monitoreo industrial.',
        efficiency: 'Eficiencia OEE',
        quality: 'Índice de Calidad',
        downtime: 'Tiempo de Parada',
        throughput: 'Toneladas / Turno',
        objetivo: 'Meta',
        turno: 'últimos 8 turnos',
        demo: 'Datos simulados: cada pocos segundos llega una lectura nueva, como en un tablero conectado a la planta.'
      }
    },
    analyzer: {
      title: 'Laboratorio de Datos (Beta)',
      subtitle: 'Sube tu archivo CSV para generar análisis automáticos de Pareto y Regresión.',
      upload: 'Subir Archivo CSV',
      downloadTemplate: 'Descargar Plantilla Base',
      stats: 'Estadísticas Complementarias',
      pareto: 'Análisis de Pareto Personalizado',
      regression: 'Análisis de Regresión Lineal',
      noData: 'Por favor, sube un archivo CSV para ver los resultados.',
      error: 'Error al procesar el archivo. Asegúrate de que el formato sea correcto (Columnas: Causa, Valor).'
    },
    services: {
      title: 'Soluciones de Alto Nivel',
      subtitle: 'Herramientas de vanguardia para la industria moderna',
      items: [
        { title: 'Agentes de IA', desc: 'Creación de agentes autónomos para optimizar procesos y atención.', icon: Bot },
        { title: 'Automatización de Formatos', desc: 'Digitalización y flujo automático de documentos críticos.', icon: FileJson },
        { title: 'Business Intelligence', desc: 'Dashboards avanzados en Power BI y Tableau.', icon: BarChart3 },
        { title: 'AppSheet & Power Automate', desc: 'Desarrollo de aplicaciones low-code y flujos de trabajo.', icon: Zap },
        { title: 'Big Data & SQL', desc: 'Arquitectura de datos robusta y escalable.', icon: Database },
        { title: 'Análisis Estadístico en R', desc: 'Modelado matemático profundo para predicción.', icon: LineChart },
      ]
    },
    contact: {
      title: 'Iniciemos la Conversación',
      subtitle: 'Cuéntame tu caso en 15 minutos. Te digo si tiene solución y por dónde empezaría, sin compromiso.',
      gmail: 'Enviar Correo (Gmail)',
      whatsapp: 'WhatsApp Directo',
      whatsappPersonal: 'WhatsApp Personal',
      whatsappMx: 'WhatsApp México',
      linkedin: 'Perfil de LinkedIn',
      phone: 'Llamar Directo',
      formTitle: 'O escríbeme directamente',
      formName: 'Nombre completo',
      formEmail: 'Correo electrónico',
      formMessage: '¿En qué puedo ayudarte?',
      formSubmit: 'Enviar mensaje',
      formSending: 'Enviando...',
      formSuccess: '¡Mensaje enviado! Te responderé pronto.',
      formError: 'No se pudo enviar.',
      formErrorLink: 'Abrir el mensaje en tu correo',
    },
    footer: '© 2026 Diego Hernández. Todos los derechos reservados.',
  },
  en: {
    nav: {
      portfolio: 'Portfolio',
      portfolioFull: 'Project portfolio',
      resume: 'Resume',
      about: 'About me',
      solutions: 'Solutions',
      contact: 'Contact',
    },
    hero: {
      title: 'Diego Hernández',
      subtitle: 'Development · Industrial Analytics & AI',
      description: 'I help industrial companies and public institutions turn their data into decisions: I automate the repetitive work, build the system they are missing, and leave the team knowing how to use it.',
      cta: 'Book a free diagnostic',
      freeConsult: 'The first diagnostic call is free',
    },
    analytics: {
      title: 'Advanced Analytics Showcase',
      subtitle: 'This is how I find where the problem is before proposing a solution',
      pareto: {
        title: 'Pareto Chart (80/20)',
        desc: 'Sorts downtime causes from largest to smallest and adds up their weight, so you can see which ones to work on first.',
      },
      ishikawa: {
        title: 'Ishikawa Diagram (Fishbone)',
        desc: 'Takes the heaviest cause from the Pareto and looks for its origin across the 6Ms: people, machinery, methods, materials, measurement and environment.',
      },
      radar: {
        title: 'KPIs against target',
        desc: 'Each indicator against its target, sorted by how far it falls short. Delivery and efficiency are the furthest behind.',
      },
      trends: {
        title: 'Predictive Trend Analysis',
        desc: 'A line fitted to the history projects the next four weeks. The band is the likely range, and it widens as the forecast moves away from today.',
      },
      dashboard: {
        title: 'Real-Time Control Dashboard',
        desc: 'Visualization of critical KPIs for industrial monitoring.',
        efficiency: 'OEE Efficiency',
        quality: 'Quality Index',
        downtime: 'Downtime',
        throughput: 'Tonnes / Shift',
        objetivo: 'Target',
        turno: 'last 8 shifts',
        demo: 'Simulated data: a new reading arrives every few seconds, as on a board connected to the plant.'
      }
    },
    analyzer: {
      title: 'Data Lab (Beta)',
      subtitle: 'Upload your CSV file to generate automatic Pareto and Regression analysis.',
      upload: 'Upload CSV File',
      downloadTemplate: 'Download Base Template',
      stats: 'Complementary Statistics',
      pareto: 'Custom Pareto Analysis',
      regression: 'Linear Regression Analysis',
      noData: 'Please upload a CSV file to see the results.',
      error: 'Error processing the file. Make sure the format is correct (Columns: Cause, Value).'
    },
    services: {
      title: 'High-Level Solutions',
      subtitle: 'Cutting-edge tools for modern industry',
      items: [
        { title: 'AI Agents', desc: 'Creation of autonomous agents to optimize processes and support.', icon: Bot },
        { title: 'Format Automation', desc: 'Digitalization and automatic flow of critical documents.', icon: FileJson },
        { title: 'Business Intelligence', desc: 'Advanced dashboards in Power BI and Tableau.', icon: BarChart3 },
        { title: 'AppSheet & Power Automate', desc: 'Low-code app development and workflows.', icon: Zap },
        { title: 'Big Data & SQL', desc: 'Robust and scalable data architecture.', icon: Database },
        { title: 'Statistical Analysis in R', desc: 'Deep mathematical modeling for prediction.', icon: LineChart },
      ]
    },
    contact: {
      title: 'Let\'s Start the Conversation',
      subtitle: 'Tell me about your case in 15 minutes. I will tell you whether it has a solution and where I would start, no strings attached.',
      gmail: 'Send Email (Gmail)',
      whatsapp: 'Direct WhatsApp',
      whatsappPersonal: 'Personal WhatsApp',
      whatsappMx: 'WhatsApp Mexico',
      linkedin: 'LinkedIn Profile',
      phone: 'Call Direct',
      formTitle: 'Or write to me directly',
      formName: 'Full name',
      formEmail: 'Email address',
      formMessage: 'How can I help you?',
      formSubmit: 'Send message',
      formSending: 'Sending...',
      formSuccess: 'Message sent! I will get back to you soon.',
      formError: 'Could not send it.',
      formErrorLink: 'Open the message in your email app',
    },
    footer: '© 2026 Diego Hernández. All rights reserved.',
  }
};
