import {
  CatalogPlatform,
  catalogForPlatform,
} from '../src/entities/catalog-entry';
import { LegalDocumentId } from '../src/shared/legal';

const entries = catalogForPlatform(CatalogPlatform.Web).map((entry) => ({
  id: entry.id,
  name: entry.name,
}));

const legal = Object.values(LegalDocumentId);

process.stdout.write(`${JSON.stringify({ entries, legal })}\n`);
