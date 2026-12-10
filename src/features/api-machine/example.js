// The read-only example collection shipped with the app. It targets the API machine's own local mock (base_url), which
// answers from the saved examples below, so every request and test here passes without any outside service.
import {SCHEMA_21, normalizeCollection} from './model.js';

export const EXAMPLE_ID = 'example-api-machine';
const json = (code, status, body) => ({name: status, code, status, header: [{key: 'Content-Type', value: 'application/json'}], body: JSON.stringify(body, null, 2)});

export function exampleCollection() {
  return normalizeCollection({
    info: {_postman_id: EXAMPLE_ID, name: 'API machine example', schema: SCHEMA_21, description: 'A read-only example. Start the mock from this collection, then send requests or run the collection. Use Make a copy to change it.'},
    variable: [{key: 'base_url', value: 'http://127.0.0.1:4173'}, {key: 'api_token', value: 'example-token', type: 'secret'}],
    auth: {type: 'bearer', bearer: [{key: 'token', value: '{{api_token}}'}]},
    event: [{listen: 'test', script: {exec: ["pm.test('answers within 2 seconds', () => pm.expect(pm.response.responseTime).to.be.below(2000));"]}}],
    item: [
      {name: 'Status', request: {method: 'GET', auth: {type: 'noauth'}, url: '{{base_url}}/status', header: [{key: 'Accept', value: 'application/json'}]},
        response: [json(200, 'OK', {status: 'ok', version: '1.0.0'})],
        event: [{listen: 'test', script: {exec: ["pm.test('status is 200', () => pm.response.to.have.status(200));", "pm.test('says ok', () => pm.expect(pm.response.json().status).to.equal('ok'));"]}}]},
      {name: 'Orders', item: [
        {name: 'List orders', request: {method: 'GET', url: '{{base_url}}/orders?status=open', header: [{key: 'Accept', value: 'application/json'}]},
          response: [json(200, 'OK', {orders: [{id: 'ord_1042', status: 'open', total: 42.5}, {id: 'ord_1043', status: 'open', total: 18}]})],
          event: [{listen: 'test', script: {exec: ["const orders = pm.response.json().orders;", "pm.test('returns open orders', () => { pm.expect(orders).to.have.lengthOf(2); orders.forEach(o => pm.expect(o.status).to.equal('open')); });", "pm.collectionVariables.set('first_order', orders[0].id);"]}}]},
        {name: 'Get one order', request: {method: 'GET', url: {raw: '{{base_url}}/orders/:id', host: ['{{base_url}}'], path: ['orders', ':id'], variable: [{key: 'id', value: '{{first_order}}'}]}},
          response: [json(200, 'OK', {id: 'ord_1042', status: 'open', total: 42.5})],
          event: [{listen: 'test', script: {exec: ["pm.test('is the first order', () => pm.expect(pm.response.json().id).to.equal(pm.collectionVariables.get('first_order')));"]}}]},
        {name: 'Create order', request: {method: 'POST', url: '{{base_url}}/orders', header: [{key: 'Content-Type', value: 'application/json'}], body: {mode: 'raw', raw: '{\n  "item": "har gow",\n  "quantity": 2\n}', options: {raw: {language: 'json'}}}},
          response: [json(201, 'Created', {id: 'ord_1044', status: 'open'}), json(422, 'Unprocessable', {error: 'quantity must be at least 1'})],
          event: [{listen: 'test', script: {exec: ["pm.test('created', () => pm.response.to.have.status(201));", "pm.test('has an id', () => pm.expect(pm.response.json()).to.have.property('id'));"]}}]}
      ]}
    ]
  });
}
