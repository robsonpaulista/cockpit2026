'use client'

import { useState, type ComponentType, type ReactNode, type SelectHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Loader2,
  Search,
  Trophy,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { TSE_TOKENS } from '@/components/tse/tse-tokens'

/* Classes reutilizáveis (padrão da página de resultado 2026) */

export const tseControleClass =
  'h-8 rounded-lg border border-[#E5E5DF] bg-white px-2.5 text-[12.5px] text-[var(--tse-text)] outline-none transition-colors hover:border-[#D5D5CD] focus:border-[var(--tse-olive)]'
export const tseBotaoCinzaClass =
  'inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#E5E5DF] bg-white px-3 text-[12px] font-semibold text-[var(--tse-text)] transition-colors hover:bg-[#F7F7F4] disabled:opacity-50'
export const tseBotaoIconeClass = 'h-3.5 w-3.5 text-[var(--tse-muted)]'
export const tseBotaoPrimarioClass =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--tse-olive)] px-3 text-[12px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50'
export const tseBotaoAmareloClass =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[var(--tse-yellow)] px-3 text-[12px] font-bold text-[var(--tse-text)] transition-opacity hover:opacity-90 disabled:opacity-50'
export const tseCampoClass =
  'h-9 w-full rounded-lg border border-[#E5E5DF] bg-white px-2.5 text-[12.5px] text-[var(--tse-text)] outline-none transition-colors hover:border-[#D5D5CD] focus:border-[var(--tse-olive)]'
export const tseRotuloCampoClass = 'mb-1 block text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]'
export const tseBotaoContornoClass =
  'rounded-lg border border-[var(--tse-olive)] bg-white px-4 py-1.5 text-[12px] font-bold text-[var(--tse-olive)] transition-colors hover:bg-[var(--tse-olive)] hover:text-white'
export const tseBotaoNeutroClass =
  'inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5DF] bg-white px-3 py-1.5 text-[12px] font-semibold text-[var(--tse-text)] transition-colors hover:bg-[#F7F7F4]'
export const tseLinkAcaoClass =
  'text-[12px] font-semibold text-[var(--tse-olive)] hover:underline'
export const tseCardClass = 'rounded-[10px] border border-[#EAEAE5] bg-white p-4 shadow-sm'

export const tseTabela = {
  container: 'overflow-x-auto rounded-[10px] border border-[#EAEAE5] bg-white shadow-sm',
  table: 'w-full text-[13px]',
  thead: 'bg-[#FAFAF8] text-left text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]',
  th: 'px-3 py-2.5',
  tr: 'border-t border-[#F2F2EE]',
  trClicavel: 'group cursor-pointer border-t border-[#F2F2EE] transition-colors hover:bg-[#FAFAF8]',
  td: 'px-3 py-2',
} as const

/* Estrutura da página */

export function TsePage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div style={TSE_TOKENS} className="min-h-screen bg-[var(--tse-bg)] pb-12 text-[var(--tse-text)]">
      <div className={cn('mx-auto w-full max-w-[1800px] px-4 pt-5 sm:px-6 2xl:px-8', className)}>
        {children}
      </div>
    </div>
  )
}

export function TseFilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex w-full min-w-0 flex-wrap items-center gap-x-5 gap-y-2 rounded-[10px] border border-[#EAEAE5] bg-white px-4 py-2.5 shadow-sm">
      {children}
    </div>
  )
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'>

/** Select principal (município, candidato): texto grande com ícone amarelo. */
export function TseSelectGrande({
  icone: Icone,
  rotulo,
  children,
  ...props
}: SelectProps & { icone: ComponentType<{ className?: string }>; rotulo: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2">
      <Icone className="h-5 w-5 text-[var(--tse-yellow)]" />
      <span className="sr-only">{rotulo}</span>
      <span className="relative">
        <select
          {...props}
          className="cursor-pointer appearance-none bg-transparent pr-8 text-[17px] font-semibold text-[var(--tse-text)] outline-none"
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--tse-yellow)]" />
      </span>
    </label>
  )
}

/** Select secundário em linha única com rótulo lateral (zona, cargo, cenário). */
export function TsePillSelect({
  rotulo,
  children,
  layout = 'linha',
  selectClassName,
  ...props
}: SelectProps & { rotulo: string; children: ReactNode; layout?: 'coluna' | 'linha'; selectClassName?: string }) {
  return (
    <label
      className={cn(
        'text-[12px] font-semibold text-[var(--tse-muted)]',
        layout === 'coluna' ? 'flex flex-col' : 'inline-flex items-center gap-2 whitespace-nowrap',
      )}
    >
      {rotulo}
      <span className="relative">
        <select
          {...props}
          className={cn(
            'cursor-pointer appearance-none rounded-md bg-[var(--tse-yellow-strong)] py-0.5 pl-2.5 pr-7 text-[13px] font-bold text-[var(--tse-text)] outline-none',
            selectClassName,
          )}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tse-text)]" />
      </span>
    </label>
  )
}

/** Valor fixo em linha única (ex.: turno). */
export function TsePillValor({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="inline-flex items-center gap-2 whitespace-nowrap text-[12px] font-semibold text-[var(--tse-muted)]">
      {rotulo}
      <span className="w-fit rounded-md bg-[var(--tse-yellow-strong)] px-2.5 py-0.5 text-[13px] font-bold text-[var(--tse-text)]">
        {children}
      </span>
    </div>
  )
}

export type TseAba<T extends string> = { id: T; label: string }

export function TseTabs<T extends string>({
  abas,
  ativa,
  onChange,
  className,
}: {
  abas: readonly TseAba<T>[]
  ativa: T
  onChange: (id: T) => void
  className?: string
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex max-w-full flex-wrap items-center gap-1 rounded-[10px] border border-[#E6E6DF] bg-[#F2F2ED] p-1',
        className,
      )}
    >
      {abas.map((a) => {
        const ativo = a.id === ativa
        return (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={ativo}
            onClick={() => onChange(a.id)}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12.5px] tracking-[-0.01em] transition-all duration-150',
              ativo
                ? 'bg-white font-semibold text-[var(--tse-text)] shadow-[0_1px_2px_rgba(15,23,42,0.08)] ring-1 ring-black/[0.04]'
                : 'font-medium text-[var(--tse-muted)] hover:bg-white/60 hover:text-[var(--tse-text)]',
            )}
          >
            {ativo ? (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tse-yellow)]" aria-hidden />
            ) : null}
            {a.label}
          </button>
        )
      })}
    </div>
  )
}

/* Cards e dados */

export function TseCard({
  titulo,
  subtitulo,
  acao,
  children,
  className,
}: {
  titulo?: ReactNode
  subtitulo?: ReactNode
  acao?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <section className={cn(tseCardClass, className)}>
      {titulo || acao ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {titulo ? <h2 className="text-[15px] font-bold">{titulo}</h2> : null}
            {subtitulo ? <p className="mt-0.5 text-[12px] text-[var(--tse-muted)]">{subtitulo}</p> : null}
          </div>
          {acao}
        </div>
      ) : null}
      {children}
    </section>
  )
}

export function TseDados({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn('mt-4 space-y-3 text-[14px]', className)}>{children}</dl>
}

export function TseDado({ rotulo, valor, sufixo }: { rotulo: ReactNode; valor: ReactNode; sufixo?: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{rotulo}</dt>
      <dd className="text-right font-bold tabular-nums">
        {valor}
        {sufixo ? <span className="font-normal text-[var(--tse-muted)]"> {sufixo}</span> : null}
      </dd>
    </div>
  )
}

/** Barra grossa com o percentual centrado sobre a faixa (não corta em % baixos). */
export function TseBarraRotulo({ pct, rotulo }: { pct: number; rotulo: ReactNode }) {
  const largura = Math.min(100, Math.max(0, pct))
  return (
    <div className="relative mt-2 h-4 overflow-hidden rounded bg-[var(--tse-zero)]">
      <div className="h-full bg-[var(--tse-green)]" style={{ width: `${largura}%` }} />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-bold text-[var(--tse-text)]">
        {rotulo}
      </div>
    </div>
  )
}

/** Barra de votos + número, usada nas células das tabelas. */
export function TseBarraValor({
  valor,
  max,
  formatado,
  larguraNumero = 'w-14',
  cor = 'verde',
}: {
  valor: number
  max: number
  formatado: ReactNode
  larguraNumero?: string
  cor?: 'verde' | 'amarelo'
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-[#EEEEEE]">
        <div
          className={cn('h-full', cor === 'verde' ? 'bg-[var(--tse-green)]' : 'bg-[var(--tse-yellow)]')}
          style={{ width: `${max > 0 ? (valor / max) * 100 : 0}%` }}
        />
      </div>
      <span
        className={cn('text-right font-bold tabular-nums', larguraNumero, valor === 0 && 'text-[var(--tse-muted)]')}
      >
        {formatado}
      </span>
    </div>
  )
}

export function TsePill({
  children,
  tom = 'verde',
  className,
}: {
  children: ReactNode
  tom?: 'verde' | 'amarelo' | 'neutro'
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-bold tabular-nums',
        tom === 'verde' && 'bg-[var(--tse-green)] text-white',
        tom === 'amarelo' && 'bg-[var(--tse-yellow)] text-white',
        tom === 'neutro' && 'bg-[var(--tse-bar)] font-semibold text-[var(--tse-muted)]',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function TseRank({ posicao }: { posicao: number }) {
  return (
    <span
      className={cn(
        'inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[12px] font-black tabular-nums',
        posicao <= 3 ? 'bg-[var(--tse-yellow)] text-white' : 'bg-[var(--tse-bar)] text-[var(--tse-gold-text)]',
      )}
    >
      {posicao}º
    </span>
  )
}

/** Selo de status com cor livre (verde, amarelo, azul ou cinza conforme o domínio). */
export function TseStatus({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--tse-bar)] px-2 py-0.5 text-[11px] font-bold leading-none"
      style={{ boxShadow: `inset 0 0 0 1px ${cor}` }}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: cor }} aria-hidden />
      {children}
    </span>
  )
}

export type TseItemLista<T extends string> = {
  id: T
  label: ReactNode
  valor: number
  cor: string
  /** Sufixo do valor principal (ex.: "posts"). */
  rotuloValor?: string
  /** Coluna extra à direita (ex.: engajamento médio) — exige `colunas`. */
  extra?: ReactNode
  /** Destaca o item (ex.: maior engajamento médio) com ícone de campeão. */
  destaque?: boolean
}

/** Lista lateral com quadrado colorido e contagem; clicar filtra (clicar de novo limpa). */
export function TseListaFiltro<T extends string>({
  titulo,
  itens,
  ativo,
  onChange,
  formatar = (n) => n.toLocaleString('pt-BR'),
  colunas,
}: {
  titulo: ReactNode
  itens: readonly TseItemLista<T>[]
  ativo: T | null
  onChange: (id: T | null) => void
  formatar?: (n: number) => string
  /** Cabeçalhos no padrão tabela (sem grades). */
  colunas?: { label: string; valor: string; extra: string }
}) {
  const limpar =
    ativo != null ? (
      <button type="button" onClick={() => onChange(null)} className={tseLinkAcaoClass}>
        Todos
      </button>
    ) : null

  if (colunas) {
    const grade = 'grid grid-cols-[minmax(0,1fr)_3.25rem_4.5rem] items-center gap-x-2'
    return (
      <section className={tseCardClass}>
        <div className="flex items-center justify-end">{limpar}</div>
        <div
          className={cn(
            grade,
            'px-2 text-[11px] font-bold uppercase tracking-wide text-[var(--tse-muted)]',
            limpar ? 'mt-1' : undefined,
          )}
          role="row"
        >
          <span>{colunas.label}</span>
          <span className="text-right">{colunas.valor}</span>
          <span className="text-right">{colunas.extra}</span>
        </div>
        <ul className="mt-1 text-[13px]">
          {itens.map((item) => {
            const sel = item.id === ativo
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onChange(sel ? null : item.id)}
                  aria-pressed={sel}
                  className={cn(
                    grade,
                    'w-full rounded-md px-2 py-1.5 text-left hover:bg-[var(--tse-yellow-soft)]',
                    sel && 'bg-[var(--tse-yellow-soft)] font-bold',
                    item.destaque && !sel && 'bg-[var(--tse-yellow-soft)]/70',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-3 w-3 shrink-0" style={{ backgroundColor: item.cor }} aria-hidden />
                    <span className="min-w-0 truncate">{item.label}</span>
                  </span>
                  <strong className="text-right tabular-nums">{formatar(item.valor)}</strong>
                  <span
                    className={cn(
                      'inline-flex items-center justify-end gap-1 text-right tabular-nums',
                      item.destaque ? 'font-semibold text-[var(--tse-gold-text)]' : 'text-[var(--tse-muted)]',
                    )}
                  >
                    {item.destaque ? (
                      <Trophy className="h-3 w-3 shrink-0" aria-label="Maior engajamento médio" />
                    ) : null}
                    <span>{item.extra ?? '—'}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  return (
    <section className={tseCardClass}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold">{titulo}</h2>
        {limpar}
      </div>
      <ul className="mt-3 space-y-1 text-[13px]">
        {itens.map((item) => {
          const sel = item.id === ativo
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onChange(sel ? null : item.id)}
                aria-pressed={sel}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-[var(--tse-yellow-soft)]',
                  sel && 'bg-[var(--tse-yellow-soft)] font-bold',
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="h-3 w-3 shrink-0" style={{ backgroundColor: item.cor }} aria-hidden />
                  <span className="min-w-0 truncate">{item.label}</span>
                </span>
                <strong className="shrink-0 tabular-nums">
                  {formatar(item.valor)}
                  {item.rotuloValor ? (
                    <span className="ml-1 font-semibold text-[var(--tse-muted)]">{item.rotuloValor}</span>
                  ) : null}
                </strong>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function TseThOrdenavel<T extends string>({
  col,
  sortCol,
  sortAsc,
  onSort,
  alinhar = 'left',
  className,
  children,
}: {
  col: T
  sortCol: T
  sortAsc: boolean
  onSort: (col: T) => void
  alinhar?: 'left' | 'right'
  className?: string
  children: ReactNode
}) {
  const ativo = col === sortCol
  return (
    <th
      className={cn(tseTabela.th, alinhar === 'right' && 'text-right', className)}
      aria-sort={ativo ? (sortAsc ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(col)}
        className={cn(
          'inline-flex items-center gap-1 uppercase hover:text-[var(--tse-text)]',
          ativo && 'text-[var(--tse-text)]',
        )}
      >
        {children}
        {ativo ? (
          sortAsc ? (
            <ArrowUp className="h-3 w-3" aria-hidden />
          ) : (
            <ArrowDown className="h-3 w-3" aria-hidden />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden />
        )}
      </button>
    </th>
  )
}

/** Chevron da última coluna das tabelas expansíveis. */
export function TseChevronCelula({ aberta }: { aberta: boolean }) {
  return (
    <td className="px-2 py-2 text-[var(--tse-muted)] group-hover:text-[var(--tse-olive)]">
      <ChevronRight className={cn('h-4 w-4 transition-transform', aberta && 'rotate-90')} />
    </td>
  )
}

/* Controles */

export function TseBusca({
  value,
  onChange,
  placeholder,
  className = 'w-56',
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  className?: string
}) {
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tse-muted)]"
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'h-8 rounded-lg border border-[#E5E5DF] bg-[#FAFAF8] pl-8 pr-3 text-[12.5px] text-[var(--tse-text)] outline-none transition-colors placeholder:text-[var(--tse-muted)] hover:border-[#D5D5CD] focus:border-[var(--tse-olive)] focus:bg-white',
          className,
        )}
      />
    </div>
  )
}

export function TseSegmentado<T extends string>({
  opcoes,
  valor,
  onChange,
}: {
  opcoes: readonly { id: T; label: ReactNode }[]
  valor: T
  onChange: (id: T) => void
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-0.5 rounded-[8px] border border-[#E6E6DF] bg-[#F2F2ED] p-0.5 text-[12px]">
      {opcoes.map((o) => {
        const ativo = o.id === valor
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={ativo}
            onClick={() => onChange(o.id)}
            className={cn(
              'rounded-[6px] px-2.5 py-1 tracking-[-0.01em] transition-all duration-150',
              ativo
                ? 'bg-white font-semibold text-[var(--tse-text)] shadow-[0_1px_2px_rgba(15,23,42,0.08)] ring-1 ring-black/[0.04]'
                : 'font-medium text-[var(--tse-muted)] hover:bg-white/60 hover:text-[var(--tse-text)]',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Botão cinza que abre um menu suspenso (ex.: opções de exportação). */
export function TseMenu({
  icone: Icone,
  rotulo,
  ocupado = false,
  rotuloOcupado,
  largura = 'w-72',
  children,
}: {
  icone: ComponentType<{ className?: string }>
  rotulo: ReactNode
  ocupado?: boolean
  rotuloOcupado?: ReactNode
  largura?: string
  children: (fechar: () => void) => ReactNode
}) {
  const [aberto, setAberto] = useState<boolean>(false)
  const fechar = () => setAberto(false)
  return (
    <div className="relative">
      <button
        type="button"
        disabled={ocupado}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className={tseBotaoCinzaClass}
      >
        {ocupado ? (
          <Loader2 className={cn(tseBotaoIconeClass, 'animate-spin')} />
        ) : (
          <Icone className={tseBotaoIconeClass} />
        )}
        {ocupado ? (rotuloOcupado ?? rotulo) : rotulo}
      </button>
      {aberto && (
        <>
          <button
            type="button"
            aria-label="Fechar menu"
            className="fixed inset-0 z-10 cursor-default"
            onClick={fechar}
          />
          <div
            role="menu"
            className={cn(
              'absolute right-0 z-20 mt-1 divide-y divide-[#EEEEEE] overflow-hidden rounded-lg border border-[var(--tse-border)] bg-white text-left shadow-lg',
              largura,
            )}
          >
            {children(fechar)}
          </div>
        </>
      )}
    </div>
  )
}

export function TseMenuItem({
  titulo,
  descricao,
  onClick,
}: {
  titulo: ReactNode
  descricao?: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="block w-full px-3 py-2.5 text-left hover:bg-[var(--tse-yellow-soft)]"
    >
      <span className="block text-[13px] font-bold">{titulo}</span>
      {descricao ? <span className="block text-[11px] text-[var(--tse-muted)]">{descricao}</span> : null}
    </button>
  )
}

/* Estados */

export function TseCarregando({ texto, className }: { texto: string; className?: string }) {
  return (
    <div className={cn('flex min-h-[40vh] items-center justify-center gap-2 text-[var(--tse-muted)]', className)}>
      <Loader2 className="h-5 w-5 animate-spin text-[var(--tse-yellow)]" />
      {texto}
    </div>
  )
}

export function TseVazio({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-[var(--tse-border)] bg-white p-6 text-center text-[14px] text-[var(--tse-muted)]">
      {children}
    </div>
  )
}

export function TseErro({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-red-200 bg-white p-4 text-sm text-red-700">{children}</div>
  )
}

export function TseCarregarMais({ restantes, onClick }: { restantes: number; onClick: () => void }) {
  if (restantes <= 0) return null
  return (
    <div className="mt-6 flex justify-center">
      <button type="button" onClick={onClick} className={tseBotaoContornoClass}>
        Carregar mais ({restantes.toLocaleString('pt-BR')} restantes)
      </button>
    </div>
  )
}

/* Modal */

/**
 * Moldura de modal: cabeçalho branco, corpo cinza rolável e rodapé de ações. Aplica os tokens TSE.
 * Vai para o body porque o `PageTransition` aplica `transform`, que prenderia o `fixed` à página.
 */
export function TseModal({
  id,
  titulo,
  subtitulo,
  onClose,
  rodape,
  largura = 'max-w-3xl',
  children,
}: {
  id: string
  titulo: ReactNode
  subtitulo?: ReactNode
  onClose: () => void
  rodape?: ReactNode
  largura?: string
  children: ReactNode
}) {
  if (typeof document === 'undefined') return null
  return createPortal(
    <div style={TSE_TOKENS} className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={cn(
          'flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl bg-white text-[var(--tse-text)] shadow-xl',
          largura,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#EEEEEE] px-6 py-4">
          <div className="min-w-0">
            <h2 id={id} className="text-[17px] font-bold">
              {titulo}
            </h2>
            {subtitulo ? <p className="mt-0.5 text-[12px] text-[var(--tse-muted)]">{subtitulo}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-md p-1 text-[var(--tse-muted)] hover:bg-[var(--tse-bar)] hover:text-[var(--tse-text)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[var(--tse-bg)] px-6 py-5">{children}</div>
        {rodape ? (
          <div className="flex items-center justify-between gap-3 border-t border-[#EEEEEE] px-6 py-3">{rodape}</div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
