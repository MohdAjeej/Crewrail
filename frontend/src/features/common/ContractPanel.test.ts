import { describe, expect, it } from 'vitest';
import { operationOptions } from './ContractPanel';
import { operationFields, type BodyOperation } from '@/lib/api/operationBody';
import { endpoints } from '@/lib/api/endpoints';
import collection from '../../../docs/crewrail.postman_collection.json';

const requests = collection.item.flatMap(g => g.item.map(i => i.request));
describe('collection forms', () => {
  it.each(Object.keys(operationFields) as BodyOperation[])('serializes %s from form values', id => {
    const e = endpoints[id];
    const r = requests.find(item => {
      const url = typeof item.url === 'string' ? item.url : (item.url as {raw:string}).raw;
      return e.method === item.method && e.path === url.replace('{{baseUrl}}','').replace(/\{\{\w+\}\}/g, ':id');
    });
    if (!r || !('body' in r) || !r.body) throw Error(id);
    const input = JSON.parse(r.body.raw);
    const data = new FormData();
    for (const [key,value] of Object.entries(input)) {
      if (value !== false) data.set(key, String(value));
      if (/^\d{4}-\d\d-\d\dT/.test(String(value))) input[key] = new Date(String(value)).toISOString();
    }
    data.set('unexpected', 'ignored');
    expect(operationOptions(id, data, 'record').body).toEqual(input);
  });
  it('sends the generation period as query parameters and no body', () => {
    const form = new FormData();
    form.set('from','2028-02-03');
    form.set('to','2028-02-01');
    expect(() => operationOptions('schedule.generate',form,'test')).toThrow();
    form.set('to','2028-02-06');
    expect(operationOptions('schedule.generate',form,'test')).toEqual({params:{id:'test'},query:{from:'2028-02-03',to:'2028-02-06'},body:undefined});
  });
  it('requires a selected row for irreversible actions', () => {
    expect(() => operationOptions('privacy.releaseHold', new FormData())).toThrow('Missing record ID');
  });
});
