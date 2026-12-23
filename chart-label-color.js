'use strict';

// Point labels share the series line color; bright solar lines use a darker text-only override.
window.UTechChartLabelColor = {
    solar: '#997300',
    // Pages with a specialized numeric format provide one formatter for both hover modes.
    format(chart, dataset, value) {
        if (chart.$pointLabelFormat) return chart.$pointLabelFormat(dataset, value);
        const match = (dataset.label || '').match(/^(.+?)\s*[（(](.+)[）)]$/);
        const axis = chart.scales[dataset.yAxisID || 'y'];
        const title = axis?.options?.title?.text || '';
        const unit = match ? match[2] : (title.match(/[（(](.+)[）)]$/)?.[1] || title);
        const digits = dataset.valueDigits ?? (unit === 'ppm' ? 0 : chart.canvas?.id === 'windChartP61' ? 2 : 1);
        return {labelText: (match ? match[1] : dataset.label || '') + '_', valueText: Number(value).toFixed(digits) + unit};
    },
    text(chart, dataset, value) {
        const parts = this.format(chart, dataset, value);
        return parts.labelText + parts.valueText;
    },
    resolve(dataset) {
        if (typeof dataset.pointLabelColor === 'string' && dataset.pointLabelColor) return dataset.pointLabelColor;
        if (typeof dataset.borderColor === 'string' && dataset.borderColor) return dataset.borderColor;
        return '#000';
    }
};
