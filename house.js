// The house at the end of the page: one fullscreen WGSL shader on its own canvas.
export async function createHouse(canvas, phase) {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw new Error('WebGPU is not available');
  const device = await adapter.requestDevice();
  const context = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format });
  const module = device.createShaderModule({ code: await (await fetch('scene.wgsl')).text() });
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto', vertex: { module }, fragment: { module, targets: [{ format }] },
  });
  const data = new Float32Array(24);
  const buffer = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer } }] });

  return {
    lost: device.lost,
    draw(sky, seconds, foot, look) {
      const scale = Math.min(devicePixelRatio, 1.5);
      const w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      data.set([w, h, seconds, foot, ...sky.zenith, sky.night, ...sky.horizon, sky.lamp, ...sky.light, phase, ...sky.sun, look, 0]);
      device.queue.writeBuffer(buffer, 0, data);
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store' }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
    },
  };
}
