'use strict';

// Point labels share the series line color; bright solar lines use a darker text-only override.
window.UTechChartLabelColor = {
    solar: '#997300',
    resolve(dataset) {
        if (typeof dataset.pointLabelColor === 'string' && dataset.pointLabelColor) return dataset.pointLabelColor;
        if (typeof dataset.borderColor === 'string' && dataset.borderColor) return dataset.borderColor;
        return '#000';
    }
};
