package dev.kevin.kevarcane.domain.engine

import dev.kevin.kevarcane.domain.model.MapNode
import dev.kevin.kevarcane.domain.model.MapState
import dev.kevin.kevarcane.domain.model.NodeType
import dev.kevin.kevarcane.domain.model.RngState
import kotlin.math.floor

/**
 * Carte d'un acte (`src/engine/map.ts`) : graphe de 15 étages, 6 chemins qui montent sans se croiser,
 * un gardien au sommet.
 */
object MapGen {
    const val ROWS = 15
    const val COLS = 7
    const val TREASURE_ROW = 7
    private const val PATHS = 6

    fun generate(rng: RngState): MapState {
        val grid = LinkedHashMap<Pair<Int, Int>, MapNode>()
        var nextId = 0

        fun get(
            r: Int,
            c: Int,
        ): MapNode = grid.getOrPut(r to c) { MapNode(nextId++, r, c, NodeType.COMBAT, mutableListOf()) }

        // edges[r] = liste de (colonne de départ, colonne d'arrivée) pour éviter les croisements
        val edges = List(ROWS) { mutableListOf<Pair<Int, Int>>() }
        val starts = mutableListOf<Int>()
        for (p in 0 until PATHS) {
            var col = Rng.int(rng, 0, COLS - 1)
            if (p < 2) {
                // garantit au moins deux départs distincts
                while (col in starts) col = Rng.int(rng, 0, COLS - 1)
            }
            starts += col
            for (r in 0 until ROWS - 2) {
                val from = get(r, col)
                val opts = listOf(col - 1, col, col + 1).filter { it in 0 until COLS }
                val from0 = col
                val valid = opts.filter { to -> edges[r].none { (a, b) -> (a < from0 && b > to) || (a > from0 && b < to) } }
                val choices = valid.ifEmpty { listOf(col) }
                val to = choices[floor(Rng.next(rng) * choices.size).toInt()]
                val dest = get(r + 1, to)
                if (dest.id !in from.next) from.next += dest.id
                edges[r] += col to to
                col = to
            }
        }
        val boss = get(ROWS - 1, COLS / 2)
        boss.type = NodeType.BOSS
        for (n in grid.values) if (n.row == ROWS - 2) n.next = mutableListOf(boss.id)

        val nodes = grid.values.sortedBy { it.id }
        assignTypes(rng, nodes)
        return MapState(nodes, ROWS, COLS)
    }

    private fun assignTypes(
        rng: RngState,
        nodes: List<MapNode>,
    ) {
        val parents = HashMap<Int, MutableList<MapNode>>()
        for (n in nodes) for (id in n.next) parents.getOrPut(id) { mutableListOf() } += n
        val ordered = nodes.sortedWith(compareBy({ it.row }, { it.col }))
        for (n in ordered) {
            if (n.type == NodeType.BOSS) continue
            n.type =
                when (n.row) {
                    0 -> NodeType.COMBAT
                    TREASURE_ROW -> NodeType.TRESOR
                    ROWS - 2 -> NodeType.FEU
                    else -> {
                        val parentTypes = parents[n.id].orEmpty().map { it.type }.toSet()
                        val opts =
                            listOf(
                                NodeType.COMBAT to 46,
                                NodeType.EVENEMENT to 22,
                                NodeType.ELITE to if (n.row >= 4) 13 else 0,
                                NodeType.FEU to if (n.row >= 5 && n.row != ROWS - 3) 11 else 0,
                                NodeType.MARCHAND to if (n.row >= 3) 8 else 0,
                            )
                        // pas deux élites / feux / marchands d'affilée
                        val filtered =
                            opts.filter { (t, w) ->
                                w > 0 && !(t != NodeType.COMBAT && t != NodeType.EVENEMENT && t in parentTypes)
                            }
                        Rng.weighted(rng, filtered)
                    }
                }
        }
    }

    fun startNodes(map: MapState): List<MapNode> = map.nodes.filter { it.row == 0 }

    fun node(
        map: MapState,
        id: Int,
    ): MapNode = map.nodes.firstOrNull { it.id == id } ?: throw IllegalArgumentException("Nœud $id introuvable")

    fun reachable(
        map: MapState,
        pos: Int?,
    ): List<MapNode> = if (pos == null) startNodes(map) else node(map, pos).next.map { node(map, it) }
}
