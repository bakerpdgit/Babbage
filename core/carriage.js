// Adapter used by the bench viewport. There is no second animation clock.
export function carriagePose(machine) {
  if (!machine.bench) throw Error('Select the six-digit fixture')
  return machine.view
}
