// Package migrations 는 스키마의 정본인 SQL 마이그레이션을 담는다(번호순으로 적용).
// 적용한 파일은 고치지 않는다 — 바꿀 것이 있으면 다음 번호의 파일을 더한다(체크섬이 다르면 기동이 멈춘다).
package migrations

import "embed"

// FS 는 *.sql 파일들이다.
//
//go:embed *.sql
var FS embed.FS
