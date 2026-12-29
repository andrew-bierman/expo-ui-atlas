import { createInstance, type ParseKeys } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { AppLocale, appConfig, type TranslationCatalog } from './app-config';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    strictKeyChecks: true;
    returnNull: false;
    resources: { translation: typeof appConfig.messages };
  }
}

export const esMessages = {
  navigation: {
    catalog: 'Catálogo',
    guide: 'Guía',
    customize: 'Personalizar',
    docs: 'Docs',
    done: 'Listo',
    detail: 'Explorar espécimen',
    documentation: 'Documentación',
    legal: 'Información',
    customizeTitle: 'Personalizar {{name}}',
    docsTitle: 'Docs de {{name}}',
  },
  catalog: {
    search: 'Buscar componentes',
    webSearch: 'Buscar componentes, modificadores, interacciones…',
    filters: 'Filtros',
    allApis: 'Todas las API',
    allCategories: 'Todas las categorías',
    clearFilters: 'Limpiar filtros',
    collections_one: '{{count}} colección',
    collections_other: '{{count}} colecciones',
    empty: 'No hay componentes coincidentes',
    row: '{{family}} · {{category}}',
    detailSummary: '{{family}} · {{summary}}',
    notFound: 'Componente no encontrado',
    notFoundBody: 'Vuelve al catálogo para seguir explorando.',
    back: 'Volver al catálogo',
    availableOn: 'Disponible en {{platforms}}',
    platformSeparator: ' o ',
    unavailable: 'No disponible en esta plataforma',
    chooseAvailable: 'Elige un componente disponible en este dispositivo.',
  },
  families: {
    universal: {
      label: 'Universal',
      description: 'API compartida con controles nativos en este dispositivo.',
    },
    swiftui: {
      label: 'SwiftUI',
      description:
        'Acceso directo a los controles y modificadores nativos de Apple.',
    },
    compose: {
      label: 'Compose',
      description:
        'Componentes directos de Jetpack Compose y Material en Android.',
    },
  },
  categories: {
    Actions: 'Acciones',
    Inputs: 'Entradas',
    Selection: 'Selección',
    Feedback: 'Retroalimentación',
    Presentation: 'Presentación',
    Content: 'Contenido',
    Layout: 'Disposición',
    Navigation: 'Navegación',
    Modifiers: 'Modificadores',
  },
  guide: {
    intro:
      'Explora componentes nativos, variantes listas para usar y personalización opcional.',
    familyTitle: '{{family}} · {{countLabel}}',
    usage: {
      title: 'Prueba, personaliza, compara.',
      body: 'Abre una colección para explorar variantes listas para usar sin configuración. Abre Personalizar cuando quieras combinar ajustes. Los controles de componente cambian propiedades nativas reales; los controles de entorno cambian apariencia, tinte, dirección, ancho y margen interior. Edita el JSON para aplicar una configuración repetible. Restablecer restaura tanto las propiedades como el estado de interacción.',
    },
    boundaries: {
      title: 'Conoce los límites.',
      body: 'El catálogo muestra los controles disponibles en este dispositivo. Algunos estilos requieren versiones más recientes del sistema operativo. Las extensiones de widgets no pueden ejecutarse dentro de Expo Go. El atlas cubre variaciones documentadas para aplicaciones; no todas las combinaciones de modificadores nativos están representadas.',
    },
    specimen: {
      title: 'Lee un espécimen.',
      body: 'El título de una variante nombra el ajuste que se demuestra. Los ajustes relacionados se activan cuando es necesario; por ejemplo, el grosor de línea usa un gráfico de líneas. Los ejemplos de presentación tienen una acción Abrir para que pruebes la hoja o el diálogo real. Restablecer restaura los ajustes iniciales de ese ejemplo.',
    },
    extension: {
      title: 'Diseñado para extenderse.',
      body: 'Las colecciones y controles usan identificadores tipados. Los esquemas declaran opciones permitidas, valores predeterminados y límites numéricos; las mismas definiciones producen variantes listas para usar y controles opcionales de prueba. Por lo tanto, añadir una opción agrega una comparación sin duplicar la pantalla.',
    },
    resourcesTitle: 'Acerca de y soporte',
    privacyAction: 'Política de privacidad',
    supportAction: 'Soporte',
    noticesAction: 'Avisos de código abierto',
    docsTitle: 'Documentación oficial',
    docsAction: 'Abrir la documentación de Expo UI del SDK {{sdkMajor}}',
  },
  reference: {
    attribution:
      'Documentación oficial de Expo · SDK {{sdkVersion}} · Instantánea {{date}}',
    overview:
      'No hay una página de componente dedicada indexada para esta colección en este SDK. El resumen oficial de la familia está disponible abajo.',
    openOfficial: 'Abrir página oficial ↗',
    missing: 'No hay referencia incluida disponible para esta colección.',
    externalOnly: 'Lee esta referencia en el sitio web oficial.',
    closeNotFound: 'Cierra esta hoja y vuelve al catálogo.',
  },
  examples: {
    reset: 'Restablecer ejemplo',
    viewRecipe: 'Ver receta',
    hideRecipe: 'Ocultar receta',
    liveControls: 'Controles en vivo',
    localExperiment:
      'Cambia las propiedades del componente y el entorno nativo. Tu experimento se mantiene local en este espécimen.',
    renderError:
      'Este espécimen no se pudo renderizar. Comprueba tu versión de Expo Go y restablece para volver a intentarlo.',
    title: '{{index}}. {{title}}',
  },
  tuning: {
    nativeDefault: 'Valor nativo predeterminado',
    rangeLabel: '{{label}}: {{value}}',
    override: 'Sobrescribir {{label}}',
  },
  legal: {
    shareNotices: 'Exportar avisos de dependencias',
    notFoundTitle: 'Documento no encontrado',
    notFoundBody: 'Cierra esta hoja y elige un documento desde la Guía.',
  },
  configuration: {
    instructions:
      'Edita los valores abajo y luego aplica. Los cambios sin aplicar permanecen hasta que elijas Aplicar o Restablecer. Las claves y valores no compatibles se rechazan.',
    apply: 'Aplicar configuración',
    applied: 'Configuración aplicada',
    invalidJson: 'Introduce un JSON válido.',
    objectRequired: 'Usa un objeto JSON con valores de control.',
    unknownControl: 'Control desconocido: {{id}}',
    unsupportedValue: 'Valor no compatible para {{id}}',
    invalidValue: 'Valor no válido para {{id}}',
  },
  environment: {
    appearance: 'Apariencia',
    accent: 'Tinte nativo',
    direction: 'Dirección de disposición',
    width: 'Ancho de vista previa (%)',
    padding: 'Margen interior de vista previa',
  },
  notFound: {
    title: 'Territorio inexplorado',
    body: 'Esta página no existe.',
    back: 'Volver al atlas →',
  },
} as const satisfies TranslationCatalog;

export const i18n = createInstance();
void i18n.use(initReactI18next).init({
  lng: appConfig.localization.defaultLocale,
  fallbackLng: appConfig.localization.fallbackLocale,
  defaultNS: 'translation',
  resources: {
    [appConfig.localization.defaultLocale]: { translation: appConfig.messages },
    [AppLocale.Es]: { translation: esMessages },
  },
  initAsync: false,
  returnNull: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export { useTranslation };
export type MessageKey = ParseKeys;
