"""What every mesh of the captured scene is: its surface, whether the game moves it, and the zone it belongs to."""

# the layers of the rooms (place/mesh.js, LAYERS), in their order
LAYERS = ['paint', 'vinyl', 'panel', 'wood', 'cloth', 'steel', 'tile', 'card', 'plain', 'rubber', 'leather', 'grime']
LAYER_CLASS = {'paint': 'painted_wall', 'vinyl': 'vinyl', 'panel': 'ceiling', 'wood': 'wood', 'cloth': 'fabric', 'steel': 'stainless',
               'tile': 'tile', 'card': 'card', 'plain': 'plastic', 'rubber': 'rubber', 'leather': 'leather', 'grime': 'plastic'}
# names of materials of the simulator and of the game
BY_NAME = {
    'Paint_VC': 'painted_steel', 'Site_VC': 'painted_steel', 'Room_VC': 'painted_wall', 'Paint_Yellow': 'painted_steel', 'Paint_Blue': 'painted_steel',
    'Paint_Red': 'painted_steel', 'Paint_Grey': 'painted_steel', 'Paint_Dark': 'weathered_steel', 'Steel_Bare': 'galvanized', 'Chrome': 'stainless',
    'Crane_Rope': 'weathered_steel', 'Grating': 'galvanized', 'Floor_Plate': 'deck_plate', 'Rubber': 'rubber', 'Wood': 'wood', 'Crew': 'fabric',
    'Outbreak_Steel': 'painted_steel', 'Outbreak_SignCase': 'painted_steel', 'Outbreak_Person': 'fabric', 'Outbreak_Pane': 'plastic', 'Outbreak_Papers': 'card', 'Outbreak_Sign': 'plastic',
}
GLASS = {'Glass', 'Glass_Clear'}
SHINES = {'Outbreak_Lamp', 'outbreak_screens', 'outbreak_lights', 'outbreak_lights_beacons', 'Outbreak_DeckSign', 'Outbreak_Exit', 'Outbreak_BoatLamp', 'Lamp', 'Site_Window'}
# drawn by the game as soft effects; a renderer with real shadows and light does not need them
NOT_BUILT = {'Outbreak_Spot', 'Outbreak_Dust'}

EQUIPMENT = ('gen_set', 'pump_skid', 'sea_pump', 'valve_', 'xmas_tree', 'cooler', 'crane_', 'lifeboat', 'drum__', 'crate__', 'pallet__', 'floodlight', 'cable_tray', 'ropes')
MOVES = ('crane_', 'ropes', 'windsock', 'crew', 'bridge_gate')
# static small hard-edged equipment that gets real bevels in the exported model
BEVELLED = ('gen_set', 'pump_skid', 'sea_pump', 'valve_', 'xmas_tree', 'drum__', 'crate__', 'pallet__', 'floodlight')
ROOMS_OF_ACCOMMODATION = ('lobby', 'corridor', 'medical', 'drying', 'mess', 'store', 'cabin1', 'cabin2', 'cabin3', 'cabin4')


def surface_class(material_name, layer=None):
    if layer is not None:
        return LAYER_CLASS[LAYERS[min(int(layer), len(LAYERS) - 1)]]
    return BY_NAME.get(material_name, 'painted_steel')


def dynamic(obj, material_names, boat_parents):
    """A reason when the game moves, hides or redraws this mesh while it runs; None for still scenery."""
    path, name = obj['path'], obj['name']
    if obj['skinned'] or 'outbreak_people' in path:
        return 'characters and what they carry'
    if obj['parent'] in boat_parents:
        return 'the vessel moves'
    if 'platform' in path:
        return 'animated machinery of the platform' if name.startswith(MOVES) else None
    if 'outbreak_place' in path:
        if name.startswith('room_') or name == 'lamps':
            return None
        return 'appears as the story goes on' if name.startswith('later_') else 'status displays'
    if 'outbreak_decks' in path:
        if name.startswith('deck_') or set(material_names) <= {'Outbreak_SignCase', 'Outbreak_DeckSign'}:
            return None
        return 'water and warning lights'
    if 'outbreak_quarters' in path and set(material_names) <= {'Outbreak_Sign', 'Outbreak_Exit', 'Outbreak_Papers'}:
        return None
    if 'outbreak_ladders' in path:
        return 'ladders and hatches are used by the player'
    return 'doors, things that can be taken and other parts of the gameplay'


def zones(obj, way):
    """The packages a still mesh goes into, besides the complete one."""
    name, path, out = obj['name'], obj['path'], []
    if name.startswith('room_'):
        room = name[5:]
        out.append('interiors/' + room)
        if way != 'below' and room in ROOMS_OF_ACCOMMODATION:
            out.append('accommodation/accommodation_block')
    elif 'platform' in path:
        if name.startswith(('rooms__', 'leaf__', 'quarters__', 'static__Site_Window')):
            out.append('accommodation/accommodation_block')
        elif name.startswith(EQUIPMENT):
            out.append('industrial_equipment/platform_equipment')
        else:
            out.append('exterior/platform_exterior')
    elif 'outbreak_quarters' in path:
        out.append('accommodation/accommodation_block')
    elif 'outbreak_decks' in path:
        out.append('exterior/platform_exterior')
    return out
