const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('assets/utech-main.js','utf8');
const cells = new Map();
for(let i=0;i<10;i++) cells.set('outsideDay'+i+'Solar',{textContent:'old',style:{}});
const pending=[];
let user='grower';
const context=vm.createContext({
    MAIN_SUMMARY_DAYS:10, console,
    document:{getElementById:id=>cells.get(id)},
    getTenDayJstDateKey:offset=>'2026-12-'+String(21-offset).padStart(2,'0'),
    getTenDayJstNowSqlDateTime:()=> '2026-12-21 12:00:00',
    getMainUserIdInputValue:()=>user,
    fetchDataSafe:(...args)=>new Promise(resolve=>pending.push({args,resolve}))
});
vm.runInContext(source.slice(source.indexOf('function getSummaryRowDateKey('),source.indexOf('function resetTenDayRainfallSummary(')),context);
const rows=[
    {recorded_at:'2026-12-20 23:50:00',solar_radiation:'1000'},
    {recorded_at:'2026-12-21 00:00:00',solar_radiation:100},
    {recorded_at:'2026-12-21 00:10:00',solar_radiation:null},
    {recorded_at:'2026-12-21 00:30:00',solar_radiation:200},
    {recorded_at:'2026-12-21 00:30:00',solar_radiation:200},
    {recorded_at:'2026-12-21 00:40:00',solar_radiation:''},
    {recorded_at:'2026-12-21 00:50:00',solar_radiation:'bad'},
    {recorded_at:'2026-12-19 00:00:00',solar_radiation:0}
];
const map=context.createDailySolarMap(rows);
assert.equal(map.get('2026-12-20').total,.6);
assert.equal(map.get('2026-12-21').total,.18);
assert.equal(map.get('2026-12-21').count,2);
context.renderTenDaySolarSummary(map);
assert.equal(cells.get('outsideDay9Solar').textContent,'0.2');
assert.equal(cells.get('outsideDay8Solar').textContent,'0.6');
assert.equal(cells.get('outsideDay7Solar').textContent,'0.0');
assert.equal(cells.get('outsideDay6Solar').textContent,'-');
assert.equal(cells.get('outsideDay9Solar').style.color,'#FF0000');
assert.equal(cells.get('outsideDay7Solar').style.color,'#FF0000','valid zero is red');
assert.equal(cells.get('outsideDay6Solar').style.color,'#000');
vm.runInContext(source.slice(source.indexOf('function buildTenDaySummaryCells('),source.indexOf('function initializeTenDaySummaryTables(')),context);
for(const prefix of ['outside','house']){
    const grid={querySelector:()=>null,innerHTML:''};
    cells.set(prefix+'TempSummaryGrid',grid);
    context.buildTenDaySummaryCells(prefix,prefix==='outside');
    assert.equal(grid.innerHTML.includes('積算日射量'),prefix==='outside');
    if(prefix==='outside'){
        assert.ok(grid.innerHTML.indexOf('雨量(mm)')<grid.innerHTML.indexOf('積算日射量'));
        assert.equal((grid.innerHTML.match(/id="outsideDay\dSolar"/g)||[]).length,10);
    }
}
(async()=>{
    const old=context.loadTenDaySolarSummary('grower');
    assert.deepEqual(JSON.parse(JSON.stringify(pending[0].args)),['grower','P31',{start:'2026-12-12 00:00:00',end:'2026-12-21 12:00:00'}]);
    const latest=context.loadTenDaySolarSummary('grower');
    pending[1].resolve({data:rows}); await latest;
    pending[0].resolve({data:[]}); await old;
    assert.equal(cells.get('outsideDay9Solar').textContent,'0.2','old request must not overwrite latest');
    const changed=context.loadTenDaySolarSummary('grower');
    user='another'; pending[2].resolve({data:rows}); await changed;
    assert.equal(cells.get('outsideDay9Solar').textContent,'-','ignore results after user changes');
    user='grower';
    const failed=context.loadTenDaySolarSummary('grower');
    pending[3].resolve({data:[]}); await failed;
    assert.equal(cells.get('outsideDay9Solar').textContent,'-');
    assert.match(fs.readFileSync('index.html','utf8'),/ハウス外日射量（P31）/);
    assert.ok(!source.includes('.status-temp-label:last-child'),'rainfall must not overwrite solar label');
    console.log('Ten-day solar tests passed: day totals, missing/zero data, rounding, row order, P31 source/range, stale responses and user switching.');
})().catch(error=>{console.error(error);process.exitCode=1;});
