import 'gridstack/dist/gridstack.min.css';
import { GridStack } from 'gridstack';
import './style.css';
import { Gantt, ProjectModel, TaskModel } from '@bryntum/gantt-enterprise';
import { TreeGrid } from '@bryntum/grid-enterprise';
import { TaskBoard } from '@bryntum/taskboard-enterprise';
import type { Model, Store } from '@bryntum/core-enterprise';

// Bryntum component configurations
import { getGanttConfig , getTaskBoardConfig, getGridConfig } from './bryntumConfig';

// Extend Gantt to include taskBoard reference
interface GanttWithTaskBoard extends Gantt {
    taskBoard?: TaskBoard;
}

// Extend TaskBoard to include gantt reference
interface TaskBoardWithGantt extends TaskBoard {
    gantt?: Gantt;
}

// Initialize GridStack with drag handle set to widget headers
const gridstack = GridStack.init({
    cellHeight : 100,
    handle     : '.widget-header',
    draggable  : {
        cancel : '.widget-content'
    },
    resizable : {
        handles : 'all' // Enable resize from all corners and edges
    }
});

// Helper to create widget with a header (drag handle) and container element
function createWidget(
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    containerId: string
) {
    const widget = gridstack.addWidget({ id, x, y, w, h });
    const content = widget.querySelector('.grid-stack-item-content');
    if (content) {
        const header = document.createElement('div');
        header.className = 'widget-header';
        header.innerHTML = `<span class="b-row-reorder-grip"></span>`;
        content.appendChild(header);

        const container = document.createElement('div');
        container.id = containerId;
        container.className = 'widget-content';
        content.appendChild(container);
    }
    return widget;
}

// Add GridStack widgets with containers for Bryntum components
createWidget('gantt-widget', 0, 0, 6, 8, 'gantt-container');
createWidget('taskboard-widget', 8, 0, 6, 8, 'taskboard-container');
createWidget('grid-widget', 0, 8, 12, 4, 'grid-container');

// Shared project model - this is the key to syncing all components
const project = new ProjectModel({
    autoLoad : false,  // Load manually after components are ready
    loadUrl  : 'data.json',

    startDate : '2026-01-09',
    endDate   : '2026-04-01',

    autoSetConstraints : true,

    // General calendar is used by default
    calendar : 'general',

    // Add custom fields to tasks for TaskBoard
    taskStore : {
        fields    : ['status', 'weight'],
        listeners : {
            // Change percentDone when changing status
            update({ record, changes }: { source: Store, record: Model, changes: Record<string, unknown> }) {
                const task = record as TaskModel & { status: string };
                if (changes.status) {
                    switch (task.status) {
                        case 'todo':
                            task.percentDone = 0;
                            break;
                        case 'wip':
                            task.percentDone = 50;
                            break;
                        case 'review':
                            task.percentDone = 90;
                            break;
                        case 'done':
                            task.percentDone = 100;
                            break;
                    }
                }
            }
        }
    },

    validateResponse : true
});


// Initialize Bryntum components after page layout is complete
window.addEventListener('load', () => {
    const gantt = new Gantt(getGanttConfig(project)) as GanttWithTaskBoard;

    // Create TaskBoard - using type assertion due to cross-package type conflicts
    const taskBoard = new TaskBoard(getTaskBoardConfig(project)) as TaskBoardWithGantt;
    // Link components together
    gantt.taskBoard = taskBoard;
    taskBoard.gantt = gantt;

    // Create Grid showing all tasks
    const grid = new TreeGrid(getGridConfig(project));

    // Load data after all components are ready
    project.load();
});