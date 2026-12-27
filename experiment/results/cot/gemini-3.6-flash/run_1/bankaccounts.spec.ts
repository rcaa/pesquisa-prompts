describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");
    cy.route("GET", "/bankAccounts").as("getBankAccounts");

    cy.database("find", "users", {}).then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("should render the list of bank accounts for the authenticated user", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.get("h2").contains("Bank Accounts").should("be.visible");
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item-").should("have.length.at.least", 1);
  });

  it("should navigate to create bank account form and successfully create a new bank account", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("eq", "/bankaccounts/new");
    cy.get("h2").contains("Create Bank Account").should("be.visible");

    cy.getBySel("bankaccount-bankName-input").find("input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").find("input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").find("input").type("9876543210");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount").its("status").should("eq", 200);

    cy.location("pathname").should("eq", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "First National Bank");
  });

  it("should display validation errors when bank account form inputs are invalid", () => {
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Validate Bank Name (< 5 characters)
    cy.getBySel("bankaccount-bankName-input").find("input").type("Bank").blur();
    cy.getBySel("bankaccount-bankName-input").should(
      "contain",
      "Must contain at least 5 characters"
    );

    // Validate Routing Number (neq 9 digits)
    cy.getBySel("bankaccount-routingNumber-input").find("input").type("1234").blur();
    cy.getBySel("bankaccount-routingNumber-input").should(
      "contain",
      "Must contain a valid routing number"
    );

    // Validate Account Number (< 9 digits)
    cy.getBySel("bankaccount-accountNumber-input").find("input").type("12345").blur();
    cy.getBySel("bankaccount-accountNumber-input").should(
      "contain",
      "Must contain at least 9 digits"
    );

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should soft delete a bank account", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-delete").first().click();

    cy.wait("@deleteBankAccount").its("status").should("eq", 200);
    cy.getBySelLike("bankaccount-list-item-").first().should("contain", "(Deleted)");
  });

  it("should show empty state header when user has no active bank accounts", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    // Delete all bank accounts listed for the user
    cy.get("body").then(($body) => {
      if ($body.find('[data-test="bankaccount-delete"]').length > 0) {
        cy.getBySel("bankaccount-delete").each(($el) => {
          cy.wrap($el).click();
          cy.wait("@deleteBankAccount");
        });
      }
    });

    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
  });
});
