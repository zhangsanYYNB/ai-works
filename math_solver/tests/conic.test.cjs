'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/engine.js');

function solve(curve, line, options = {}) {
  return engine.solve(curve, { mode: 'conic', conicLine: line, ...options });
}

test('circle intersections expose exact points, Vieta values, chord, midpoint and custom expressions', () => {
  const result = solve('x^2+y^2=1', 'y=x/2', {
    conicExpression: '(x1-x2)^2+(y1-y2)^2'
  });
  assert.equal(result.kind, 'conic');
  assert.deepEqual(result.intersections.map(({ x, y }) => [x, y]), [
    ['-2*sqrt(5)/5', '(-1/5)*sqrt(5)'], ['2*sqrt(5)/5', '(1/5)*sqrt(5)']
  ]);
  assert.match(result.answerText, /x₁\+x₂ = 0/);
  assert.match(result.answerText, /x₁x₂ = -4\/5/);
  assert.match(result.answerText, /弦长 = 2/);
  assert.match(result.answerText, /中点 = \(0, 0\)/);
  assert.equal(result.custom, '4');
  const subscript=solve('x^2+y^2=1','y=x/2',{conicExpression:'x_1-x_2'});
  assert.equal(subscript.custom,'(-4/5)*sqrt(5)');
  assert.equal(result.conic.plotAvailable, true);
  assert.equal(result.conic.points.length, 2);
  assert.ok(result.steps.some(step => step.title === '代入直线并消元'));
  assert.doesNotThrow(() => JSON.stringify(result));
});

test('a tangent is represented by a double root and a zero-length chord', () => {
  const result = solve('x^2+y^2=1', 'y=1', { conicExpression: 'x1-x2' });
  assert.equal(result.solutions.length, 1);
  assert.equal(result.solutions[0].multiplicity, 2);
  assert.deepEqual(result.intersections, [{ x: '0', y: '1', multiplicity: 2 }]);
  assert.match(result.answerText, /弦长 = 0/);
  assert.equal(result.custom, '0');
});

test('a vertical line eliminates x and applies Vieta to y; no-real cases stay real-safe', () => {
  const vertical = solve('x^2+y^2=1', 'x=0');
  assert.equal(vertical.conic.rootVariable, 'y');
  assert.match(vertical.answerText, /y₁\+y₂ = 0/);
  assert.match(vertical.answerText, /y₁y₂ = -1/);
  assert.match(vertical.answerText, /弦长 = 2/);
  const missed = solve('x^2+y^2=1', 'y=2');
  assert.equal(missed.answerText, '无实交点');
  assert.equal(missed.intersections.length, 0);
  assert.equal(missed.conic.points.length, 0);
});

test('parabolas and parameter assignments retain exact algebra and draw numeric points', () => {
  const parabola = solve('x^2=4y', 'y=x');
  assert.deepEqual(parabola.intersections.map(({ x, y }) => [x, y]), [['0', '0'], ['4', '4']]);
  assert.match(parabola.answerText, /弦长 = 4\*sqrt\(2\)/);
  const symbolic = solve('a*x^2+y^2=1', 'y=k*x');
  assert.equal(symbolic.intersections.length, 2);
  assert.equal(symbolic.conic.plotAvailable, false);
  assert.match(symbolic.notes.join(' '), /Δ>0/);
  const assigned = solve('a*x^2+y^2=1', 'y=k*x', { conicValues: 'a=2,k=1' });
  assert.equal(assigned.intersections.length, 2);
  assert.ok(assigned.intersections.every(point => point.x.includes('sqrt(3)')));
  assert.equal(assigned.conic.plotAvailable, true);
  assert.equal(assigned.conic.points.length, 2);
});

test('smart mode keeps conic-looking equation pairs on the general system solver', () => {
  const result=engine.solve('x^2+y^2=1;y=x/2');
  assert.equal(result.kind,'system');
  assert.equal(result.solutionSets.length,2);
  assert.deepEqual(result.solutionSets.map(set=>set.map(value=>value.variable)),[['x','y'],['x','y']]);
});

test('multiple curve-line groups use consecutive root aliases and mix their coordinates', () => {
  const sameCurve=solve('x^2+y^2=1','y=x/2',{
    conicGroups:[{curve:'x^2+y^2=1',line:'x=0'}],
    conicExpression:'x1+x2+x3+x4'
  });
  assert.equal(sameCurve.conic.groups.length,2);
  assert.match(sameCurve.answerText,/P3 = \(0, -1\).*P4 = \(0, 1\)/);
  assert.match(sameCurve.answerText,/y₃\+y₄ = 0/);
  assert.equal(sameCurve.custom,'0');
  assert.deepEqual(sameCurve.conic.points.map(point=>point.label),['P1','P2','P3','P4']);
  const mixed=solve('x^2+y^2=1','y=0',{
    conicGroups:[{curve:'x^2=4y',line:'y=x'}],
    conicExpression:'x1*x2+x3*x4'
  });
  assert.equal(mixed.custom,'-1');
  assert.match(mixed.answerText,/x₃\+x₄ = 4/);
});

test('mixed-root equation systems substitute aliases and report equality status', () => {
  const result=solve('x^2+y^2=1','y=0',{
    conicGroups:[{curve:'x^2=4y',line:'y=x'}],
    conicExpression:'x_1+x_2=0; x_3*x_4=0; y_3-y_4=-4'
  });
  assert.equal(result.custom,'0=0;0=0;-4=-4');
  assert.match(result.answerText,/0 = 0（成立）/);
  assert.match(result.answerText,/-4 = -4（成立）/);
  const mixed=solve('x^2+y^2=1','y=0',{
    conicGroups:[{curve:'x^2=4y',line:'y=x'}],
    conicExpression:'x_1+x_2+x_3+x_4; x_3+x_4=0'
  });
  assert.equal(mixed.custom,'4;4=0');
  assert.match(mixed.answerText,/4 = 0（不成立）/);
});

test('conic mode rejects non-polynomial curves, nonlinear lines and unbound parameter values', () => {
  assert.throws(() => solve('sin(x)+y=1', 'y=x'), /多项式|三角/);
  assert.throws(() => solve('x^2+y^2=1', 'x^2+y=1'), /次数/);
  assert.throws(() => solve('a*x^2+y^2=1', 'y=x', { conicValues: 'a=b+1' }), /未赋值变量/);
  assert.throws(() => solve('x^2+y^2=1', ''), /直线方程/);
});
