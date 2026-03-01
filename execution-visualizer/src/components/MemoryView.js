import React from 'react';
import './MemoryView.css';

const MemoryView = ({ data, selectedNode }) => {
  // Memory regions from the execution flow
  const memoryRegions = [
    {
      name: 'Boot Sector',
      address: '0x7C00',
      size: '512 bytes',
      type: 'boot_sector',
      description: 'BIOS loads MBR here',
      lifetime: 'until stage 2 loads'
    },
    {
      name: 'Stage 2 Loader',
      address: '0x7E00',
      size: '2 sectors (1024 bytes)',
      type: 'loader',
      description: 'Stage 2 bootloader code',
      lifetime: 'until kernel loads'
    },
    {
      name: 'Kernel Code',
      address: '0x100000',
      size: 'Variable',
      type: 'kernel_code',
      description: 'Kernel executable code',
      lifetime: 'entire runtime'
    },
    {
      name: 'Kernel Stack',
      address: 'stack_top variable',
      size: '16KB',
      type: 'stack',
      description: 'Initial kernel stack',
      lifetime: 'entire runtime'
    },
    {
      name: 'Thread Stacks',
      address: 'After kernel_end',
      size: '4KB each (6 max)',
      type: 'thread_stack',
      description: 'Per-thread stacks',
      lifetime: 'thread lifetime'
    },
    {
      name: 'Thread Pool',
      address: 'Static array',
      size: '12 × sizeof(struct thread)',
      type: 'thread_pool',
      description: 'Pre-allocated thread structures',
      lifetime: 'entire runtime'
    }
  ];

  return (
    <div className="memory-view">
      <h2>Memory Layout</h2>
      <p className="intro">
        Complete memory map showing where data structures, code, and stacks
        are located in memory, their sizes, lifetimes, and ownership.
      </p>
      
      <div className="memory-map">
        {memoryRegions.map((region, idx) => (
          <div key={idx} className="memory-region">
            <div className="region-header">
              <span className="region-name">{region.name}</span>
              <span className="region-type">{region.type}</span>
            </div>
            
            <div className="region-details">
              <div className="region-detail">
                <strong>Address:</strong> <code>{region.address}</code>
              </div>
              <div className="region-detail">
                <strong>Size:</strong> {region.size}
              </div>
              <div className="region-detail">
                <strong>Description:</strong> {region.description}
              </div>
              <div className="region-detail">
                <strong>Lifetime:</strong> {region.lifetime}
              </div>
            </div>
          </div>
        ))}
      </div>
      
      <div className="memory-diagram">
        <h3>Memory Layout Diagram</h3>
        <div className="diagram">
          <div className="memory-block high">
            <div className="block-label">High Memory</div>
          </div>
          
          <div className="memory-block stack">
            <div className="block-label">Thread Stacks (4KB each)</div>
            <div className="block-address">After kernel_end</div>
          </div>
          
          <div className="memory-block kernel">
            <div className="block-label">Kernel Code & Data</div>
            <div className="block-address">0x100000</div>
          </div>
          
          <div className="memory-block loader">
            <div className="block-label">Stage 2 Loader</div>
            <div className="block-address">0x7E00</div>
          </div>
          
          <div className="memory-block boot">
            <div className="block-label">Boot Sector (MBR)</div>
            <div className="block-address">0x7C00</div>
          </div>
          
          <div className="memory-block low">
            <div className="block-label">Low Memory (BIOS)</div>
            <div className="block-address">0x0000</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MemoryView;
