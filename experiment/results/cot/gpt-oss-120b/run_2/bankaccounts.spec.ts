/// <reference types="cypress" />

import faker from "faker";

/**
 * Bank Accounts UI acceptance tests
 *
 * The tests cover:
 *  - Listing existing bank accounts
 *  - Creating a new bank account (happy path)
 *  - Form validation (required fields & length constraints)
 *  - Soft‑deleting a bank account
 *  - Empty state when a user has no bank accounts
 *
 * The project provides a set of custom Cypress commands:
 *  - cy.loginByApi(username, password?) – logs in via the API and returns the response
 *  - cy.getBySel(selector) – shortcut for `[data-test=${selector}]`
 *  - cy.getBySelLike(selector) – shortcut for `[data-test*=${selector}]`
 *  - cy.task('db:seed') – reseeds the in‑memory DB
 *  - cy.task('filter:database', {entity, query}) – returns filtered DB rows
 *  - cy.task('find:database', {entity, query}) – returns a single DB row
 *
 * The default seeded user is `testuser`. Its password is stored in the
 * Cypress env variable `defaultPassword` (populated from the backend env).
 */

describe("Bank Accounts", () => {
  const username = "testuser";
  const password = Cypress.env("defaultPassword");

  /**
   * Helper – returns the currently logged‑in user id.
   */
  const getLoggedInUserId = (): Cypress.Chainable<string> => {
    return cy
      .request("GET", `${Cypress.env("apiUrl")}/checkAuth`)
      .its("body.user.id");
  };

  /**
   * Helper – removes all bank accounts for a given user via the API.
   */
  const deleteAllBankAccounts = (userId: string) => {
    // fetch accounts belonging to the user
    return cy
      .task("filter:database", {
        entity: "bankAccounts",
        query: { userId },
      })
      .then((accounts: any[]) => {
        if (!accounts?.length) {
          return;
        }
        // delete each account (soft‑delete)
        const deleteRequests = accounts.map((acc) =>
          cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${acc.id}`)
        );
        return Cypress.Promise.all(deleteRequests);
      });
  };

  beforeEach(() => {
    // Reset DB and log in before every test
    cy.task("db:seed");
    cy.loginByApi(username, password).its("body.user.id").as("currentUserId");
  });

  it("lists the current user's bank accounts", function () {
    // Ensure we have at least one account for the seeded user
    cy.get("@currentUserId").then((userId) => {
      // fetch expected accounts directly from the DB
      cy.task("filter:database", {
        entity: "bankAccounts",
        query: { userId },
      }).then((expectedAccounts: any[]) => {
        // navigate to the list page
        cy.visit("/bankaccounts");

        // UI should render a list item for each account
        cy.getBySelLike("bankaccount-list-item-").should(
          "have.length",
          expectedAccounts.length
        );

        // each rendered item should contain the bank name
        expectedAccounts.forEach((acc) => {
          cy.getBySel(`bankaccount-list-item-${acc.id}`)
            .should("contain", acc.bankName)
            .within(() => {
              // non‑deleted accounts have a Delete button
              if (!acc.isDeleted) {
                cy.getBySel("bankaccount-delete").should("be.visible");
              }
            });
        });
      });
    });
  });

  it("creates a new bank account with valid data", function () {
    const newBank = {
      bankName: faker.company.companyName(),
      routingNumber: faker.random.number({ min: 100000000, max: 999999999 }).toString(),
      accountNumber: faker.random.number({ min: 1000000000, max: 999999999999 }).toString(),
    };

    cy.get("@currentUserId").then((userId) => {
      // capture the count before creation
      cy.task("filter:database", {
        entity: "bankAccounts",
        query: { userId },
      }).then((before: any[]) => {
        const beforeCount = before.length;

        // open the creation form
        cy.visit("/bankaccounts");
        cy.getBySel("bankaccount-new").click();

        // fill the form
        cy.getBySel("bankaccount-bankName-input")
          .type(newBank.bankName)
          .should("have.value", newBank.bankName);
        cy.getBySel("bankaccount-routingNumber-input")
          .type(newBank.routingNumber)
          .should("have.value", newBank.routingNumber);
        cy.getBySel("bankaccount-accountNumber-input")
          .type(newBank.accountNumber)
          .should("have.value", newBank.accountNumber);

        // submit
        cy.getBySel("bankaccount-submit").click();

        // after successful submit we are redirected back to the list
        cy.location("pathname").should("eq", "/bankaccounts");

        // verify UI shows the new account
        cy.getBySelLike("bankaccount-list-item-")
          .should("have.length", beforeCount + 1)
          .contains(newBank.bankName);

        // verify DB entry exists
        cy.task("filter:database", {
          entity: "bankAccounts",
          query: { userId, bankName: newBank.bankName },
        }).then((after: any[]) => {
          expect(after).to.have.length(1);
          const created = after[0];
          expect(created.routingNumber).to.eq(newBank.routingNumber);
          expect(created.accountNumber).to.eq(newBank.accountNumber);
          expect(created.isDeleted).to.be.false;
        });
      });
    });
  });

  it("shows validation errors on the bank account form", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-new").click();

    // Attempt to submit empty form – button should be disabled
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Invalid routing number (too short)
    cy.getBySel("bankaccount-routingNumber-input")
      .type("123")
      .blur();

    cy.getBySel("bankaccount-routingNumber-input")
      .parent()
      .find("[role='alert']")
      .should("contain", "Must contain a valid routing number");

    // Invalid account number (too short)
    cy.getBySel("bankaccount-accountNumber-input")
      .type("12")
      .blur();

    cy.getBySel("bankaccount-accountNumber-input")
      .parent()
      .find("[role='alert']")
      .should("contain", "Must contain at least 9 digits");

    // After fixing the fields, the submit button becomes enabled
    cy.getBySel("bankaccount-bankName-input")
      .type("AB")
      .blur(); // too short (min 5)

    cy.getBySel("bankaccount-bankName-input")
      .parent()
      .find("[role='alert']")
      .should("contain", "Must contain at least 5 characters");

    // Provide valid values
    cy.getBySel("bankaccount-bankName-input")
      .clear()
      .type("Valid Bank")
      .blur();
    cy.getBySel("bankaccount-routingNumber-input")
      .clear()
      .type("123456789")
      .blur();
    cy.getBySel("bankaccount-accountNumber-input")
      .clear()
      .type("1234567890")
      .blur();

    // Now the submit button should be enabled
    cy.getBySel("bankaccount-submit").should("not.be.disabled");
  });

  it("soft‑deletes a bank account", function () {
    cy.get("@currentUserId").then((userId) => {
      // Ensure at least one non‑deleted account exists
      cy.task("filter:database", {
        entity: "bankAccounts",
        query: { userId, isDeleted: false },
      }).then((accounts: any[]) => {
        expect(accounts.length).to.be.greaterThan(0);
        const target = accounts[0];

        // Visit list page and delete the target account
        cy.visit("/bankaccounts");
        cy.getBySel(`bankaccount-list-item-${target.id}`)
          .should("contain", target.bankName)
          .within(() => {
            cy.getBySel("bankaccount-delete").click();
          });

        // UI should now show "(Deleted)" label and no Delete button
        cy.getBySel(`bankaccount-list-item-${target.id}`)
          .should("contain", "(Deleted)")
          .within(() => {
            cy.getBySel("bankaccount-delete").should("not.exist");
          });

        // Verify DB flag
        cy.task("find:database", {
          entity: "bankAccounts",
          query: { id: target.id },
        }).then((updated: any) => {
          expect(updated.isDeleted).to.be.true;
        });
      });
    });
  });

  it("displays the empty state when the user has no bank accounts", function () {
    cy.get("@currentUserId").then((userId) => {
      // Remove all accounts for this user
      deleteAllBankAccounts(userId).then(() => {
        // Verify DB is empty for this user
        cy.task("filter:database", {
          entity: "bankAccounts",
          query: { userId },
        }).then((remaining: any[]) => {
          expect(remaining).to.have.length(0);
        });

        // Visit the page
        cy.visit("/bankaccounts");

        // EmptyList component should be visible
        cy.getBySel("empty-list-header")
          .should("be.visible")
          .and("contain", "No Bank Accounts");

        // No list should be rendered
        cy.getBySelLike("bankaccount-list-item-").should("not.exist");
      });
    });
  });
});
